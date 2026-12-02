/**
 * Commits one team member's module in 2-3 commits on the module's own branch
 * (e.g. member-01/destination-management) and pushes that branch for a pull
 * request into main.
 *
 * Run through commit-scripts/person-NN.bat, or:
 *   node commit-scripts/lib/commit-module.js m01
 *
 * It never changes files on disk: it switches to the branch with
 * `git symbolic-ref` + `git reset --mixed`, then stages only this member's
 * paths. The branch starts from origin/main, or continues origin/<branch>
 * if it was pushed before.
 *
 * Environment (all optional):
 *   SLT_REMOTE      git URL to use instead of the configured repository
 *   SLT_NAME        commit author name
 *   SLT_EMAIL       commit author email
 *   SLT_YES=1       do not ask for confirmation
 */
const { spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { MODULES } = require('./modules');
const { expandPaths } = require('./files');

const MAIN = 'main';
const MAX_PUSH_ATTEMPTS = 3;
const ROOT = path.resolve(__dirname, '..', '..');

const color = (code) => (text) => `\x1b[${code}m${text}\x1b[0m`;
const green = color(32);
const red = color(31);
const yellow = color(33);
const bold = color(1);
const dim = color(2);

class StopError extends Error {
  constructor(message, exitCode = 1) {
    super(message);
    this.exitCode = exitCode;
  }
}

function git(args, { allowFail = false } = {}) {
  const result = spawnSync('git', args, { cwd: ROOT, encoding: 'utf8' });
  if (result.error) throw new StopError(`Could not run git: ${result.error.message}`);
  if (result.status !== 0 && !allowFail) {
    throw new StopError(`git ${args.join(' ')} failed:\n${(result.stderr || result.stdout).trim()}`);
  }
  return { ok: result.status === 0, out: (result.stdout || '').trim(), err: (result.stderr || '').trim() };
}

function ask(question) {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => rl.question(question, (answer) => {
    rl.close();
    resolve(answer.trim());
  }));
}

function readTeamConfig() {
  const cfgPath = path.join(ROOT, 'team-tools', 'team.cfg');
  if (!fs.existsSync(cfgPath)) return {};
  const lines = fs.readFileSync(cfgPath, 'utf8').split(/\r?\n/);
  const cfg = {};
  for (const line of lines) {
    const m = line.match(/^([A-Z_]+)=(.+)$/);
    if (m) cfg[m[1]] = m[2].trim();
  }
  return cfg;
}

/* ---------------- Steps ---------------- */

function ensureRepository() {
  const teamCfg = readTeamConfig();
  const remote = process.env.SLT_REMOTE || teamCfg.REPO_URL;
  if (!remote) throw new StopError(
    'No repository URL configured.\n' +
    'Set REPO_URL in team-tools\\team.cfg, or pass the SLT_REMOTE environment variable.'
  );

  if (!fs.existsSync(path.join(ROOT, '.git'))) {
    console.log(dim('Setting up git in this folder...'));
    git(['init', '-q']);
  }
  const current = git(['remote', 'get-url', 'origin'], { allowFail: true });
  if (!current.ok) git(['remote', 'add', 'origin', remote]);
  else if (process.env.SLT_REMOTE && current.out !== remote) git(['remote', 'set-url', 'origin', remote]);
  return git(['remote', 'get-url', 'origin']).out;
}

const IDENTITY = [
  ['user.name', 'SLT_NAME', 'your full name'],
  ['user.email', 'SLT_EMAIL', 'the email address of your GitHub account'],
];

async function ensureIdentity() {
  for (const [key, envName] of IDENTITY) {
    if (process.env[envName]) git(['config', key, process.env[envName]]);
  }
  const current = () => IDENTITY.map(([key]) => git(['config', key], { allowFail: true }).out);
  let [name, email] = current();

  const preset = process.env.SLT_NAME && process.env.SLT_EMAIL;
  if (name && email && !preset && process.env.SLT_YES !== '1') {
    const answer = await ask(`Commits will be made as ${bold(`${name} <${email}>`)}. Is that you? (Y/N) `);
    if (!/^y(es)?$/i.test(answer)) name = email = '';
  }
  if (!name || !email) {
    for (const [key, , label] of IDENTITY) {
      let value = '';
      while (!value) value = await ask(`Enter ${label}: `);
      git(['config', key, value]);
    }
    [name, email] = current();
  }
  return `${name} <${email}>`;
}

function filesIn(ref) {
  return new Set(git(['ls-tree', '-r', '--name-only', ref]).out.split(/\r?\n/).filter(Boolean));
}

function switchToBranch(moduleId, mod) {
  const fetched = git(['fetch', '-q', 'origin', MAIN], { allowFail: true });
  const mainExists = fetched.ok;
  if (!fetched.ok) {
    const emptyRepo = /couldn't find remote ref/i.test(fetched.err);
    if (!emptyRepo) throw new StopError(
      'Could not download from GitHub. Check your internet connection and ' +
      'that you have access to the repository.\n' + fetched.err
    );
    if (moduleId !== 'core') throw new StopError(
      'The GitHub repository is still empty. Wait until the core baseline ' +
      'has been merged into main.', 2
    );
  }

  const trackingRef = `refs/remotes/origin/${mod.branch}`;
  const branchOnGitHub = git(
    ['fetch', '-q', 'origin', `+refs/heads/${mod.branch}:${trackingRef}`],
    { allowFail: true }
  ).ok;
  if (!branchOnGitHub) git(['update-ref', '-d', trackingRef], { allowFail: true });

  git(['symbolic-ref', 'HEAD', `refs/heads/${mod.branch}`]);
  if (branchOnGitHub) git(['reset', '-q', '--mixed', `origin/${mod.branch}`]);
  else if (mainExists) git(['reset', '-q', '--mixed', `origin/${MAIN}`]);
  else git(['read-tree', '--empty']);

  const from = branchOnGitHub
    ? `continuing origin/${mod.branch}`
    : `starting from origin/${MAIN}`;
  console.log(dim(`On branch ${mod.branch} (${from})`));
  return { merged: mainExists ? filesIn(`origin/${MAIN}`) : new Set(), branchOnGitHub };
}

function pullRequestUrl(remote, branch) {
  const m = remote.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
  return m ? `https://github.com/${m[1]}/${m[2]}/compare/${MAIN}...${branch}?expand=1` : null;
}

function printNextStep(remote, branch) {
  const url = pullRequestUrl(remote, branch);
  console.log(
    `\nNext: open a pull request from ${bold(branch)} into ${MAIN}` +
    (url ? `:\n  ${url}` : '.')
  );
  console.log(dim(
    'Ask the integration lead to merge it with "Rebase and merge" so your commits stay as they are.'
  ));
}

function moduleFiles(mod) {
  return mod.commits.map((c) => expandPaths(ROOT, c.paths));
}

function checkFilesPresent(id, mod) {
  const missing = [];
  mod.commits.forEach((c, i) => {
    for (const p of c.paths) {
      const files = expandPaths(ROOT, [p]);
      if (!files.length || files.some((f) => !fs.existsSync(path.join(ROOT, f)))) {
        missing.push(`commit ${i + 1}: ${p}`);
      }
    }
  });
  if (missing.length) {
    throw new StopError(
      `This project folder is missing files of ${MODULES[id].title}:\n` +
      `  ${missing.join('\n  ')}\n` +
      'Ask the integration lead for a complete copy of the project folder.'
    );
  }
}

function checkCoreMerged(id, merged) {
  if (id === 'core') return;
  const coreFiles = moduleFiles(MODULES.core).flat();
  const missing = coreFiles.filter((f) => !merged.has(f));
  if (!missing.length) return;
  throw new StopError(
    `The core baseline is not merged into ${MAIN} yet ` +
    `(missing: ${missing.slice(0, 3).join(', ')}` +
    `${missing.length > 3 ? ` and ${missing.length - 3} more` : ''}).\n\n` +
    'Nothing was committed. Run this again after the integration lead\'s pull request ' +
    `(${MODULES.core.branch}) has been merged.`, 2
  );
}

function checkSyntax(files) {
  const problems = [];
  for (const file of files) {
    const abs = path.join(ROOT, file);
    if (file.endsWith('.json') && !file.endsWith('package-lock.json')) {
      try {
        JSON.parse(fs.readFileSync(abs, 'utf8'));
      } catch (err) {
        problems.push(`${file}: ${err.message}`);
      }
    }
  }
  if (problems.length) {
    throw new StopError(`Syntax errors found, nothing was committed:\n${problems.join('\n\n')}`);
  }
}

function planCommits(mod) {
  return mod.commits.map((c, i) => {
    const files = expandPaths(ROOT, c.paths);
    const changes = git(
      ['status', '--porcelain', '--untracked-files=all', '--', ...files]
    ).out;
    return { index: i + 1, message: c.message, files, pending: Boolean(changes) };
  });
}

function makeCommits(plan) {
  const made = [];
  for (const commit of plan.filter((c) => c.pending)) {
    git(['add', '--', ...commit.files]);
    const staged = git(['diff', '--cached', '--name-only']).out
      .split(/\r?\n/).filter(Boolean);
    const foreign = staged.filter((f) => !commit.files.includes(f));
    if (foreign.length) {
      throw new StopError(`Unexpected staged files: ${foreign.join(', ')}`);
    }
    if (!staged.length) continue;
    git(['commit', '-q', '-m', commit.message]);
    made.push(commit);
  }
  return made;
}

function push(branch) {
  return git(['push', '-q', '-u', 'origin', branch], { allowFail: true });
}

function reportNothingToDo(mod, merged, branchOnGitHub, remote) {
  if (moduleFiles(mod).flat().every((f) => merged.has(f))) {
    console.log(green(`Your module is already merged into ${MAIN}. Nothing to do.`));
  } else {
    console.log(green(`Your commits are already on GitHub in ${mod.branch}. Nothing to do.`));
    if (branchOnGitHub) printNextStep(remote, mod.branch);
  }
}

/* ---------------- Main ---------------- */

async function main() {
  const id = process.argv[2];
  const mod = MODULES[id];
  if (!mod) {
    throw new StopError(
      `Unknown module "${id}". Use one of: ${Object.keys(MODULES).join(', ')}`
    );
  }

  console.log(bold(`\nSri Lanka Tourism Platform - commit ${mod.title}\n`));
  checkFilesPresent(id, mod);
  const remote = ensureRepository();
  const author = await ensureIdentity();

  console.log(dim('Checking what is already on GitHub...'));
  let { merged, branchOnGitHub } = switchToBranch(id, mod);
  checkCoreMerged(id, merged);
  checkSyntax(moduleFiles(mod).flat());

  let plan = planCommits(mod);
  if (!plan.some((c) => c.pending)) {
    reportNothingToDo(mod, merged, branchOnGitHub, remote);
    return;
  }

  console.log(`\nAuthor:  ${author}\nBranch:  ${mod.branch}\nRemote:  ${remote}\n`);
  for (const c of plan) {
    console.log(
      `${c.pending ? bold(`Commit ${c.index}`) : dim(`Commit ${c.index} (already on GitHub, skipped)`)}: ${c.message}`
    );
    if (c.pending) {
      for (const f of c.files) console.log(dim(`    ${f}`));
    }
  }
  const count = plan.filter((c) => c.pending).length;
  if (process.env.SLT_YES !== '1') {
    const answer = await ask(
      `\nMake ${count} commit${count > 1 ? 's' : ''} on ${mod.branch} and push to GitHub? (Y/N) `
    );
    if (!/^y(es)?$/i.test(answer)) {
      throw new StopError('Cancelled. Nothing was committed.', 1);
    }
  }

  for (let attempt = 1; attempt <= MAX_PUSH_ATTEMPTS; attempt++) {
    const made = makeCommits(plan);
    if (!made.length) {
      reportNothingToDo(mod, merged, branchOnGitHub, remote);
      return;
    }
    console.log(dim(
      `Pushing ${made.length} commit${made.length > 1 ? 's' : ''} to ${mod.branch}...`
    ));
    const pushed = push(mod.branch);
    if (pushed.ok) {
      console.log(green(`\nDone. Pushed to ${mod.branch}:`));
      console.log(git(['log', '--oneline', `-${made.length}`]).out);
      printNextStep(remote, mod.branch);
      return;
    }
    const raced = /rejected|fetch first|non-fast-forward/i.test(pushed.err);
    if (!raced || attempt === MAX_PUSH_ATTEMPTS) {
      throw new StopError(
        'Push failed. Your files are unchanged; run this script again to retry.\n' +
        pushed.err
      );
    }
    console.log(yellow(
      `${mod.branch} changed on GitHub while you were committing. ` +
      'Syncing and redoing your commits...'
    ));
    ({ merged, branchOnGitHub } = switchToBranch(id, mod));
    plan = planCommits(mod);
  }
}

main().catch((err) => {
  const exitCode = err instanceof StopError ? err.exitCode : 1;
  console.log(`\n${exitCode === 2 ? yellow(err.message) : red(err.message)}`);
  if (!(err instanceof StopError)) console.log(err.stack);
  process.exit(exitCode);
});
