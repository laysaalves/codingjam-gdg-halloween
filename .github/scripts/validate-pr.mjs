// Valida um PR contra as regras documentadas em .github/pr-rules.json (branch docs/claude-context).
// Sem dependências: roda com o Node do runner.
import { execFileSync } from 'node:child_process'
import { appendFileSync, readFileSync, writeFileSync } from 'node:fs'

const env = process.env
const rules = JSON.parse(readFileSync(env.RULES_PATH, 'utf8'))
const event = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'))
const pr = event.pull_request
const base = env.BASE_SHA || pr.base.sha
const head = env.HEAD_SHA || pr.head.sha
const body = pr.body || ''

const errors = []
const warnings = []
const err = (rule, msg, where) => errors.push({ rule, msg, where })
const warn = (rule, msg, where) => warnings.push({ rule, msg, where })

const git = (...args) => execFileSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })

// Arquivos alterados e linhas adicionadas (só o que o PR introduz é validado).
const changed = git('diff', '--name-status', '--no-renames', `${base}...${head}`)
  .split('\n').filter(Boolean).map((l) => { const [status, file] = l.split('\t'); return { status, file } })
const added = new Map()
let current = null
let lineNo = 0
for (const line of git('diff', '-U0', '--no-renames', `${base}...${head}`).split('\n')) {
  if (line.startsWith('+++ ')) { current = line.slice(6); added.set(current, []); continue }
  const hunk = line.match(/^@@ -\d+(?:,\d+)? \+(\d+)/)
  if (hunk) { lineNo = Number(hunk[1]); continue }
  if (current && line.startsWith('+') && !line.startsWith('+++')) { added.get(current).push({ n: lineNo, text: line.slice(1) }); lineNo++ }
}

const re = (p) => (p ? new RegExp(p) : null)
const docRef = (r) => (r.source ? ` _(ver ${r.source})_` : '')

// 1. Branch e título
const branch = pr.head.ref
if (rules.branchPattern && !re(rules.branchPattern).test(branch))
  err('branch', `Nome da branch \`${branch}\` fora do padrão \`${rules.branchPattern}\` (ex.: \`feat/C2-redeem-reward\`).`)
if (rules.titlePattern && !re(rules.titlePattern).test(pr.title))
  err('titulo', `Título fora do Conventional Commits: \`${pr.title}\` (ex.: \`feat(C2): valida resgate no servidor\`).`)

// 2. Issue vinculada
const closes = [...body.matchAll(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)/gi)].map((m) => Number(m[1]))
if (rules.requireClosesIssue && closes.length === 0)
  err('issue', 'A descrição precisa ter `Closes #<número da issue>`.')
for (const n of closes) {
  if (!env.GITHUB_TOKEN) break
  const res = await fetch(`https://api.github.com/repos/${env.GITHUB_REPOSITORY}/issues/${n}`, {
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json' },
  })
  if (res.status === 404) err('issue', `A issue #${n} citada em \`Closes\` não existe.`)
  else if (res.ok && (await res.json()).pull_request) err('issue', `#${n} é um PR, não uma issue.`)
}

// 3. Checklist do template
const checked = (item) => new RegExp(`-\\s*\\[[xX]\\]\\s*${item.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(body)
for (const item of rules.requiredChecklist || [])
  if (!checked(item)) err('checklist', `Item obrigatório do checklist não marcado: ${item}`)
for (const g of rules.checkboxGroups || [])
  if (!g.options.some(checked)) err('checklist', `Marque ao menos uma opção em **${g.section}**.`)

// 4. Mudança visual exige screenshot
const visual = changed.filter((c) => c.status !== 'D' && (rules.visualPaths || []).some((p) => c.file.startsWith(p)))
const hasImage = /!\[[^\]]*\]\([^)]+\)|<img\s|user-attachments\/assets\//i.test(body)
if (visual.length && !hasImage)
  err('screenshot', `Mudança visual sem screenshot na descrição (${visual.map((v) => `\`${v.file}\``).join(', ')}). Use 390×844 (skill \`verify-app\`).`)

// 5. Arquivos proibidos
for (const r of rules.forbiddenFiles || []) {
  for (const c of changed) {
    if (c.status === 'D') continue
    if (re(r.pattern).test(c.file) && !(r.except && re(r.except).test(c.file)))
      err(r.id, r.message + docRef(r), c.file)
  }
}

// 6. Regras de conteúdo (só linhas adicionadas)
for (const [list, report] of [[rules.contentRules || [], err], [rules.contentWarnings || [], warn]]) {
  for (const r of list) {
    const files = re(r.files), exclude = re(r.exclude), pattern = re(r.pattern)
    for (const [file, lines] of added) {
      if (!files.test(file) || (exclude && exclude.test(file))) continue
      if (!pattern) { if (lines.length) report(r.id, r.message + docRef(r), file); continue }
      for (const l of lines) if (pattern.test(l.text)) report(r.id, r.message + docRef(r), `${file}:${l.n}`)
    }
  }
}

// Relatório
const ok = errors.length === 0
const cell = (t) => String(t).replace(/\|/g, '\\|')
const row = (x) => `| \`${x.rule}\` | ${cell(x.msg)} | ${x.where ? `\`${cell(x.where)}\`` : ''} |`
const table = (xs) => ['| Regra | O que ajustar | Onde |', '|---|---|---|', ...xs.map(row)].join('\n')
const report = [
  `<!-- pr-docs-validation -->`,
  `## ${ok ? '✅' : '❌'} Validação por documentação`,
  ok
    ? 'O PR segue os padrões documentados. **Ainda precisa de 1 aprovação humana** para o merge.'
    : 'O PR tem desvios dos padrões documentados. Ajuste os itens abaixo e faça um novo push; a validação roda de novo.',
  errors.length ? `### Bloqueantes\n\n${table(errors)}` : '',
  warnings.length ? `### Avisos (não bloqueiam)\n\n${table(warnings)}` : '',
  `<sub>Regras: \`.github/pr-rules.json\` na branch \`${env.DOCS_BRANCH || 'docs/claude-context'}\` · baseadas no \`CLAUDE.md\`, nas skills e no template de PR.</sub>`,
].filter(Boolean).join('\n\n')

writeFileSync(env.REPORT_PATH || 'report.md', report)
if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, report + '\n')
if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `ok=${ok}\n`)
console.log(report)
process.exit(ok ? 0 : 1)
