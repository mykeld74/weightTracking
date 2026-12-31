# Android app (Trusted Web Activity)

- Publisher: Big Bearded Dev, LLC
- Package name: `us.bodyledger.app` (permanent after the first upload)
- Manifest: `static/manifest.webmanifest`
- Store listing icon: `store/play-icon-512.png`
- Privacy policy URL: `/privacy`
- Account deletion URL (for the Data safety form): `/delete-account`

## Domain verification

`static/.well-known/assetlinks.json` is an empty list until the app is signed.
Replace it with the following, using the SHA-256 fingerprints of both the
Play App Signing key (Play Console → App integrity) and your upload key:

```json
[
	{
		"relation": ["delegate_permission/common.handle_all_urls"],
		"target": {
			"namespace": "android_app",
			"package_name": "us.bodyledger.app",
			"sha256_cert_fingerprints": ["PLAY_SIGNING_SHA256", "UPLOAD_KEY_SHA256"]
		}
	}
]
```
