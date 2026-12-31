<script lang="ts">
	import { resolve } from '$app/paths';
	import { companyName, privacyUpdatedOn, supportEmail } from '$lib/legal';
</script>

<svelte:head>
	<title>Body Ledger · Privacy policy</title>
</svelte:head>

<main class="policy">
	<article class="card">
		<h1>Privacy policy</h1>
		<p class="muted">Body Ledger · {companyName} · Last updated {privacyUpdatedOn}</p>

		<p>
			Body Ledger is a private log for body composition, measurements and progress photos, provided
			by {companyName}. This policy covers the website and the Android app.
		</p>

		<h2>What we collect</h2>
		<ul>
			<li><strong>Account:</strong> name, email address and a hashed password.</li>
			<li><strong>Body profile:</strong> birthday, height, sex and target weight.</li>
			<li>
				<strong>Health and fitness entries:</strong> weight and other composition readings, body measurements,
				and GLP-1 medication, dose, injection site and dates.
			</li>
			<li><strong>Photos:</strong> the progress photos you take or upload.</li>
			<li>
				<strong>Security records:</strong> IP address and browser details for sign-in sessions, and short-lived
				counters that limit repeated attempts.
			</li>
		</ul>
		<p>
			The camera is used only when you choose to take a progress photo. We do not collect your
			location, contacts or microphone audio.
		</p>

		<h2>How we use it</h2>
		<p>
			We use it to run the app: to sign you in, store and chart your entries, calculate values such
			as BMI and BMR, send confirmation and password-reset emails, and protect accounts from abuse.
			We do not sell your data, show ads or use analytics trackers.
		</p>

		<h2>Who processes it</h2>
		<ul>
			<li><strong>Netlify</strong> hosts the app.</li>
			<li><strong>Neon</strong> hosts the database, including your photos.</li>
			<li><strong>Resend</strong> delivers confirmation and password-reset emails.</li>
		</ul>
		<p>
			We may also disclose data when the law requires it. If you create an API key, any tool you
			give it to can read your entries and photo dates; that tool's own privacy terms then apply.
		</p>

		<h2>Who can see your entries</h2>
		<p>
			Other users cannot see your entries or photos. Administrators can manage accounts (name, email
			and access) but the app gives them no view of your data. People who operate the servers and
			database have technical access, used only to maintain the service, meet legal duties or answer
			your request.
		</p>

		<h2>Security</h2>
		<p>Data is sent over encrypted HTTPS connections, and passwords are stored only as hashes.</p>

		<h2>Stored on your device</h2>
		<p>
			We use cookies to keep you signed in. So that pages open quickly, your most recent
			composition, measurement and GLP-1 history is also saved in your browser's storage on your
			device. It is removed when you sign out or delete your account.
		</p>

		<h2>Keeping and deleting data</h2>
		<p>
			We keep your data until you delete it or your account. You can delete individual entries in
			the app, or <a href={resolve('/delete-account')}>delete your whole account</a>, which removes
			it from the live database at once. Copies in our providers' backups and logs expire on their
			own schedules.
		</p>

		<h2>Your choices</h2>
		<p>
			You can review and correct your data in the app. To ask for a copy, a correction or deletion,
			email <a href="mailto:{supportEmail}">{supportEmail}</a>.
		</p>

		<h2>Children</h2>
		<p>Body Ledger is for adults aged 18 and over.</p>

		<h2>Not medical advice</h2>
		<p>
			Body Ledger is not a medical device and does not diagnose, treat or prevent any condition.
			Calculated values are estimates. Talk to a healthcare professional about medication and health
			decisions.
		</p>

		<h2>Changes and contact</h2>
		<p>
			We will update the date above when this policy changes. Questions go to {companyName} at
			<a href="mailto:{supportEmail}">{supportEmail}</a>.
		</p>

		<p><a href={resolve('/')}>Back to Body Ledger</a></p>
	</article>
</main>

<style>
	.policy {
		width: min(760px, calc(100% - 24px));
		margin: 0 auto;
		padding: 24px 0 48px;
	}

	h2 {
		margin: 28px 0 8px;
		font-size: 1.2rem;
	}

	a {
		text-decoration: underline;
		text-underline-offset: 3px;
	}
</style>
