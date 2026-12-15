// spec-guard — 명세(tasks.md)대로 한 태스크씩 진행되게 막는 PreToolUse 훅
//
// 1) tasks.md는 Bash로 고치지 못한다 (sed 한 줄로 일괄 체크 방지)
// 2) tasks.md를 한 번 고칠 때 [x]로 바뀌는 하위 태스크는 1개까지, 그것도 [~]였던 태스크만
//    [~](진행 중) 하위 태스크는 동시에 1개까지
// 3) 태스크에 적힌 파일을 고치려면, 그 파일을 다루는 하위 태스크가 [~]여야 한다
//
// 막을 때는 이유를 stderr에 쓰고 exit 2로 끝낸다. 스크립트 자체 오류는 막지 않는다(exit 0).

import fs from 'node:fs';
import path from 'node:path';

const SPEC_ROOTS = ['specs', path.join('.kiro', 'specs')];
const FREE_DIRS = ['specs/', '.kiro/', '.claude/', 'guide/', 'spec/'];
const FREE_FILES = ['question.md', 'plan.md', 'STICC.md', 'CLAUDE.md'];

function deny(msg) {
  fs.writeSync(2, '[spec-guard] ' + msg + '\n');
  process.exit(2);
}

function readStdin() {
  try { return fs.readFileSync(0, 'utf8'); } catch { return ''; }
}

function slash(p) { return p.replace(/\\/g, '/'); }

function rel(projectDir, file) {
  const abs = path.isAbsolute(file) ? file : path.join(projectDir, file);
  return slash(path.relative(projectDir, abs));
}

function isTasksFile(r) { return /(^|\/)tasks\.md$/.test(r) && !/\/_templates\//.test(r); }

// ---------- tasks.md 해석 ----------

const TASK_RE = /^(\s*)[-*+] \[( |x|X|~|-)\](\*)?\s+(\d+(?:\.\d+)*)\.?\s+(.*)$/;

function parseTasks(md) {
  const tasks = [];
  let cur = null;
  for (const line of String(md || '').split(/\r?\n/)) {
    const m = line.match(TASK_RE);
    if (m) {
      const k = m[2].toLowerCase();
      cur = { id: m[4], optional: !!m[3], status: k === 'x' ? 'x' : (k === '~' || k === '-') ? '~' : ' ', text: m[5] };
      tasks.push(cur);
    } else if (cur && /^\s+\S/.test(line)) {
      cur.text += '\n' + line;
    } else if (cur && /^\S/.test(line)) {
      cur = null;
    }
  }
  for (const t of tasks) t.leaf = !tasks.some(o => o.id.startsWith(t.id + '.'));
  return tasks;
}

function mentionedFiles(text) {
  const out = new Set();
  const re = /[\w.\-/\\]*[\w\-]+\.(?:js|mjs|cjs|ts|tsx|jsx|vue|svelte|css|scss|html|py|json|go|java|kt|rb|php|sql|yml|yaml)\b/g;
  for (const m of String(text).matchAll(re)) out.add(slash(m[0]).replace(/^\.\//, ''));
  return [...out];
}

function sameFile(target, mention) {
  return target === mention || target.endsWith('/' + mention) || mention.endsWith('/' + target);
}

function activeSpecs(projectDir) {
  const list = [];
  for (const root of SPEC_ROOTS) {
    const dir = path.join(projectDir, root);
    let names = [];
    try { names = fs.readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const d of names) {
      if (!d.isDirectory() || d.name.startsWith('_') || d.name.startsWith('.')) continue;
      const file = path.join(dir, d.name, 'tasks.md');
      let md;
      try { md = fs.readFileSync(file, 'utf8'); } catch { continue; }
      const tasks = parseTasks(md);
      const open = tasks.filter(t => t.leaf && !t.optional && t.status !== 'x');
      if (open.length) list.push({ name: d.name, rel: slash(path.relative(projectDir, file)), tasks });
    }
  }
  return list;
}

// ---------- 검사 1: tasks.md를 고칠 때 ----------

function applyEdit(oldText, input) {
  const edits = Array.isArray(input.edits) ? input.edits : [input];
  let text = oldText;
  for (const e of edits) {
    if (typeof e.old_string !== 'string' || typeof e.new_string !== 'string') return null;
    if (e.replace_all) text = text.split(e.old_string).join(e.new_string);
    else {
      const i = text.indexOf(e.old_string);
      if (i < 0) return null;
      text = text.slice(0, i) + e.new_string + text.slice(i + e.old_string.length);
    }
  }
  return text;
}

function checkTasksChange(oldText, newText, r) {
  if (oldText == null || newText == null) return;
  const before = new Map(parseTasks(oldText).map(t => [t.id, t]));
  const after = parseTasks(newText);
  if (!before.size) return; // 처음 만드는 tasks.md

  const doneNow = after.filter(t => t.leaf && t.status === 'x' && before.has(t.id) && before.get(t.id).status !== 'x');
  if (doneNow.length > 1) {
    deny(`${r}: 한 번에 하위 태스크 ${doneNow.length}개(${doneNow.map(t => t.id).join(', ')})를 [x]로 바꾸려 했습니다. ` +
      '하위 태스크는 하나씩, 구현을 마칠 때마다 그 줄만 [x]로 바꾸세요.');
  }
  for (const t of doneNow) {
    if (before.get(t.id).status !== '~') {
      deny(`${r}: ${t.id}를 [ ]에서 바로 [x]로 바꾸려 했습니다. ` +
        `먼저 ${t.id}를 [~](진행 중)로 바꾼 뒤 그 태스크의 코드를 고치고, 끝나면 [x]로 바꾸세요.`);
    }
  }
  for (const t of after) {
    if (t.leaf || t.status !== 'x') continue;
    const kids = after.filter(o => o.id.startsWith(t.id + '.') && o.leaf && !o.optional);
    const left = kids.filter(o => o.status !== 'x');
    if (left.length) deny(`${r}: 상위 태스크 ${t.id}는 하위 태스크 ${left.map(o => o.id).join(', ')}가 끝나야 [x]로 바꿀 수 있습니다.`);
  }
  const doing = after.filter(t => t.leaf && t.status === '~');
  if (doing.length > 1) {
    deny(`${r}: [~](진행 중) 하위 태스크가 ${doing.length}개(${doing.map(t => t.id).join(', ')})가 됩니다. ` +
      '진행 중인 하위 태스크는 한 번에 하나만 두세요. 지금 것을 [x]로 끝낸 뒤 다음 것을 [~]로 바꾸세요.');
  }
}

// ---------- 검사 2: 코드 파일을 고칠 때 ----------

function checkCodeFile(projectDir, r) {
  if (r.startsWith('..') || FREE_FILES.includes(r) || FREE_DIRS.some(d => r.startsWith(d))) return;
  for (const spec of activeSpecs(projectDir)) {
    const leaves = spec.tasks.filter(t => t.leaf && !t.optional);
    const owners = leaves.filter(t => mentionedFiles(t.text).some(m => sameFile(r, m)));
    if (!owners.length) continue; // 이 명세가 다루지 않는 파일
    const doing = leaves.filter(t => t.status === '~');
    if (!doing.length) {
      deny(`${r}은(는) ${spec.rel}의 태스크(${owners.map(t => t.id).join(', ')})가 다루는 파일입니다. ` +
        `코드를 고치기 전에 ${spec.rel}에서 지금 할 하위 태스크 한 줄을 Edit 도구로 [~](진행 중)로 바꾸세요.`);
    }
    if (!doing.some(t => owners.includes(t))) {
      deny(`지금 진행 중인 태스크 ${doing.map(t => t.id).join(', ')}는 ${r}을(를) 다루지 않습니다. ` +
        `진행 중인 태스크를 마쳤으면 [x]로 바꾸고, 이 파일을 다루는 태스크(${owners.map(t => t.id).join(', ')})를 [~]로 바꾼 뒤 고치세요. ` +
        '이 태스크에 꼭 필요한 파일인데 tasks.md에 빠져 있다면, 진행 중인 태스크 설명에 파일 이름을 먼저 추가하세요.');
    }
  }
}

// ---------- 검사 3: Bash ----------

function escRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// 명령이 그 파일에 "쓰는" 모양인지: 리다이렉트 대상, tee, sed -i, mv/cp/rm, PowerShell 쓰기, 스크립트 실행
function writesTo(cmd, file) {
  const f = escRe(file);
  return new RegExp(`(?<![0-9&])>>?\\s*['"]?[^\\s'"|;&]*${f}`).test(cmd) ||
    new RegExp(`\\b(tee|sed\\s+(-[a-zA-Z]*\\s+)*-i|perl\\s+-[a-zA-Z]*i|mv|cp|rm|truncate|Set-Content|Add-Content|Out-File|Remove-Item|Move-Item|Copy-Item)\\b[^|;&]*${f}`, 'i').test(cmd) ||
    new RegExp(`\\b(python3?|node|ruby|perl)\\b[^|;&]*${f}`, 'i').test(cmd) && /write|open\(.*['"]w|>|replace|sub\(/i.test(cmd);
}

function checkBash(projectDir, cmd) {
  const c = slash(cmd);
  if (writesTo(c, 'tasks.md')) {
    deny('tasks.md는 Bash(sed, 리다이렉트, 스크립트 등)로 고칠 수 없습니다. Edit 도구로 하위 태스크 한 줄씩 고치세요.');
  }
  for (const spec of activeSpecs(projectDir)) {
    const files = new Set(spec.tasks.filter(t => t.leaf && t.status !== 'x').flatMap(t => mentionedFiles(t.text)));
    const hit = [...files].find(f => writesTo(c, f));
    if (hit) deny(`${hit}은(는) ${spec.rel}의 태스크가 다루는 파일입니다. Bash로 쓰지 말고, 하위 태스크를 [~]로 바꾼 뒤 Edit/Write 도구로 고치세요.`);
  }
}

// ---------- 시작 ----------

try {
  const input = JSON.parse(readStdin() || '{}');
  const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();
  const tool = input.tool_name;
  const ti = input.tool_input || {};

  if (tool === 'Bash' || tool === 'PowerShell') checkBash(projectDir, String(ti.command || ''));

  if ((tool === 'Edit' || tool === 'MultiEdit' || tool === 'Write') && ti.file_path) {
    const r = rel(projectDir, ti.file_path);
    if (isTasksFile(r)) {
      let oldText = null;
      try { oldText = fs.readFileSync(path.join(projectDir, r), 'utf8'); } catch { /* 새 파일 */ }
      const newText = tool === 'Write' ? String(ti.content || '') : (oldText == null ? null : applyEdit(oldText, ti));
      checkTasksChange(oldText, newText, r);
    } else {
      checkCodeFile(projectDir, r);
    }
  }
} catch {
  // 훅 오류로 작업을 막지 않는다
}
process.exit(0);
