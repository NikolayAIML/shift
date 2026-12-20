import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'

// Recount the published ledger only. No model, network, or Docker access.
const report = readFileSync(new URL('./README.md', import.meta.url), 'utf8')
const rows = report.split(/\r?\n/).filter(line => /^\| \d+ \|/.test(line))
assert.equal(rows.length, 51, 'Expected all HARD-51 rows')
const ids = new Set()
const repos = new Map()
let passed = 0
let list = 0
let allowance = 0
const notes = []

function mills(value) {
  assert.match(value, /^\$\d+\.\d{3}$/)
  return Number(value.slice(1).replace('.', ''))
}

for (const [index, row] of rows.entries()) {
  const fields = row.split('|').slice(1, -1).map(s => s.trim())
  assert.equal(fields.length, 8)
  const [number, instance, repo, result, hash, price, go, note] = fields
  assert.equal(Number(number), index + 1)
  assert.match(instance, /^`instance_[\w.-]+`$/)
  assert.match(hash, /^`[0-9a-f]{12}`$/)
  assert.ok(result === '**PASS**' || result === 'FAIL')
  const id = instance.slice(1, -1)
  assert.ok(!ids.has(id), 'Duplicate task ' + id)
  ids.add(id)
  const ok = Number(result === '**PASS**')
  const totals = repos.get(repo) ?? { passed: 0, tasks: 0 }
  totals.tasks++
  totals.passed += ok
  repos.set(repo, totals)
  passed += ok
  list += mills(price)
  allowance += mills(go)
  if (!ok || note !== '—') notes.push('#' + number + ' ' + id + ' ' + (ok ? note : 'FAIL'))
}

if (process.argv.includes('--ids')) {
  console.log([...ids].join(','))
} else {
  console.log('Published rows:', passed + '/' + ids.size, (100 * passed / ids.size).toFixed(2) + '%')
  for (const [label, amount] of [['API list', list], ['Go allowance', allowance]]) {
    console.log(label, '$' + (amount / 1000).toFixed(2), 'total, $' + (amount / 1000 / ids.size).toFixed(2) + '/task')
  }
  for (const [name, totals] of repos) console.log(name, totals.passed + '/' + totals.tasks)
  console.log(notes.join('\n'))
}
