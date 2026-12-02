# Team tools

`member-helper.bat` helps each of the 12 members commit and push **their own** work safely.
It is tracked in Git (it contains no secrets), so every member gets it when cloning.

## For the integration lead (once)

1. Create the GitHub repository and push the baseline `main` branch.
2. Put the repository URL into `team.cfg` (`REPO_URL=...`) and commit it.
3. Fill in each member's `NAME=` in `members/member-NN.cfg` and the table in `docs/team-assignments.md`.
4. On GitHub, protect `main`: require a pull request and one review before merging.

## For each member

```bat
git clone <repository URL>
cd <repository folder>
team-tools\member-helper.bat 05        (use your own number)
```

The first run creates/switches to your branch. Make and test your changes, then run it again:
it shows what changed, lets you stage files **one at a time**, shows the diff, asks for a
meaningful commit message, commits with your own Git identity and pushes your branch. Then open
a Pull Request on GitHub.

What the helper refuses to do: push to `main`, force-push, stage everything with `.` or wildcards,
stage `.env` files, switch branches while you have uncommitted changes, set or change your Git
identity, or store any password or token (GitHub sign-in is handled by Git Credential Manager).

Tested on 2026-12-02 against a throwaway local repository: branch creation (without tracking
`main`), refusal of `.`, `.env` and unknown files, short-message rejection, a message containing
`"` and `&`, push of the member branch only (`main` unchanged), and stops for a wrong remote,
an empty `REPO_URL` and an unknown member number.
