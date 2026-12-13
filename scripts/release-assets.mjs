import { copyFile, link, mkdir, readdir, readFile, rename, stat, writeFile } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const { version } = JSON.parse(await readFile(path.join(root, 'desktop/package.json'), 'utf8'));
const tag = process.argv[2] || process.env.SHIFT_RELEASE_TAG || 'desktop-v' + version + '-preview.1';
if (!/^[\w.-]+$/.test(tag)) throw new Error('Invalid release tag');
const build = path.join(root, 'desktop', 'release', version);
const dir = path.join(build, 'publish');
await mkdir(dir, { recursive: true });
const installer = 'Shift-Setup-' + version + '-x64.exe';
await stat(path.join(build, installer));
const assets = ['AGENTS.md', 'Install-Shift.ps1', 'Connect-Shift.ps1'];
const allowed = new Set([installer, 'shift-run-cli-' + version + '.tgz', ...assets, 'SHA256SUMS', 'release-notes.md']);
for (const entry of await readdir(dir, { withFileTypes: true })) {
  if (!entry.isFile() || !allowed.has(entry.name)) throw new Error('Unexpected entry in publish directory: ' + entry.name);
}
const source = path.join(build, installer), published = path.join(dir, installer);
const from = await stat(source), prior = await stat(published).catch(error => {
  if (error.code !== 'ENOENT') throw error;
});
if (!prior || prior.dev !== from.dev || prior.ino !== from.ino) {
  const staged = path.join(build, '.publish-' + process.pid + '-' + installer);
  try { await link(source, staged); }
  catch (error) {
    if (!['EPERM','ENOTSUP','EXDEV'].includes(error.code)) throw error;
    await copyFile(source, staged);
  }
  await rename(staged, published);
}
for (const name of assets)
  await copyFile(path.join(root, name.endsWith('.ps1') ? 'scripts' : '', name), path.join(dir, name));
const lines = [];
for (const name of [installer, ...assets]) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(path.join(dir, name))) hash.update(chunk);
  lines.push(hash.digest('hex') + '  ' + name);
}
await writeFile(path.join(dir, 'SHA256SUMS'), lines.join('\n') + '\n');
const url = 'https://github.com/chen9965/shift/releases/download/' + tag + '/';
const body = [
  '## Shift ' + tag + ' · 高性价比并行编排引擎（MCP + Portable Skill + 本地 Web/桌面工作台）',
  '',
  '[下载 Windows 安装程序](' + url + installer + ') · [交给我的 Agent 安装和配置 Shift（AGENTS.md）](' + url + 'AGENTS.md) · [SHA-256 清单](' + url + 'SHA256SUMS)',
  '',
  '- **零迁移接入已有 Agent（Claude Code / Codex / Cursor / OpenCode / Antigravity）**：',
  '  - 便携 Skill：`npx skills add chen9965/shift`',
  '  - 本地 MCP：`claude mcp add shift -- npx -y ' + url + 'shift-run-cli-' + version + '.tgz mcp`',
  '  - 一键检测接入：`npx -y ' + url + 'shift-run-cli-' + version + '.tgz setup`',
  '- **macOS / Linux / Windows 一行启动本地 Web 工作台（需 Node 24+）**：`npx -y ' + url + 'shift-run-cli-' + version + '.tgz`',
  '- **Windows x64 桌面安装包**：直接下载上方安装程序，或把本页 `AGENTS.md` 交给你的编程 Agent 自动校验 `SHA256SUMS` 并完成安装配置。',
  '',
  '### ' + tag + ' 核心更新',
  '',
  '- **零依赖标准 stdio MCP 服务端（`shift mcp`）+ CLI（`shift arena` / `shift setup`）**：无需切换主力工具，直接在现有 Agent 内调用 `shift_arena_solve` / `shift_parallel_run` / `shift_run_status` / `shift_connections`，把重活甩给便宜模型在隔离 Git Worktree 并行求解并返回统一 Diff 与花费回执。',
  '- **标准便携技能包（`skills/shift-arena`）**：支持 `npx skills add chen9965/shift`，连上 MCP 自动便宜卸载，无 MCP 时也可在宿主 Agent 内原生态跑通 Shift 作用域交接 + 隔离工作树 + 盲测差分流程。',
  '- **自适应双档并行引擎**：新增极速高性价比 **`arena-fast`（5 席 · 2 路隔离 Worktree）** 与全量 **`arena`（12 席 v5 · 3 路隔离 Worktree + 差分对测矩阵）**，内嵌确定性 Diff 校验守住测试完整度。',
  '- **像素虚拟办公室 + 可导出 2x PNG 裁决卡 + 全局中英双语（`EN / 中文`）**：完整保留全部桌面与 Web 工作台功能，新增实时像素工位视图、高清 PNG 裁决卡导出、一键续跑交付与顶栏一键双语切换。',
  '- **实测基准**：仅用平价 `DeepSeek V4.1 Flash` 在离线容器下跑完 SWE-bench Pro V2 HARD-51 全量 51 题取得 **`48/51 = 94.12%`**（单题不到 `$0.40`），完整 SHA-256 账本见 [experiments/swebench-pro/README.md](https://github.com/chen9965/shift/blob/' + tag + '/experiments/swebench-pro/README.md)。',
];
await writeFile(path.join(dir, 'release-notes.md'), body.join('\n') + '\n');
console.log(dir);
