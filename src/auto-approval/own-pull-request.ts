/**
 * True when the token acts as the pull request's own author. GitHub refuses a
 * review that approves one's own pull request, so the action then enables
 * auto-merge only. A GitHub App's login carries a "[bot]" suffix on one side
 * and not always on the other, so the suffix is ignored.
 */
export function isOwnPullRequest(authorLogin: string, currentUser: string): boolean {
	const plain = (login: string) => login.trim().toLowerCase().replace(/\[bot\]$/, "");
	return plain(authorLogin) !== "" && plain(authorLogin) === plain(currentUser);
}
