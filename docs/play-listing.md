# Google Play listing drafts: Body Ledger

Drafts to paste into Play Console. Form wording changes, so match each answer to
the question actually shown. Check items marked **confirm** before submitting.

## Store listing

**App name** (30 characters max)

```text
Body Ledger
```

**Short description** (80 characters max)

```text
A private log for weight, body composition, measurements and progress photos.
```

**Full description** (4000 characters max)

```text
Body Ledger is a private log for tracking how your body changes over time.

LOG WHAT YOU MEASURE
• Weight and body composition, such as body fat, muscle mass and body water
• Tape measurements for chest, stomach, arms and legs
• Progress photos, taken with your camera or uploaded
• GLP-1 injections: medication, dose, site and date

SEE THE TREND
• Charts for each metric, filtered by date range or day of the week
• Goal progress toward your target weight
• Side-by-side photo comparison
• BMI, BMR and metabolic age estimates from your profile

YOUR DATA
• Import and export your composition and measurement history as CSV
• No ads and no analytics trackers
• Delete your account and data at any time

An account and an internet connection are required. For adults aged 18 and over.

Body Ledger is not a medical device and does not diagnose, treat, cure or
prevent any medical condition. It records what you enter, and calculated values
are estimates. It does not recommend medication or doses. Talk to a healthcare
professional before making health or medication decisions.
```

## Store settings

| Field          | Answer                        |
| -------------- | ----------------------------- |
| App or game    | App                           |
| Category       | Health & Fitness              |
| Price          | Free (**confirm**)            |
| Contact email  | support@bigbearded.dev        |
| Website        | https://bodyledger.us         |
| Privacy policy | https://bodyledger.us/privacy |

## App content

| Question           | Answer                                                                                                                                                                             |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Ads                | No                                                                                                                                                                                 |
| Target audience    | 18 and over only                                                                                                                                                                   |
| Government app     | No                                                                                                                                                                                 |
| Financial features | None                                                                                                                                                                               |
| Content rating     | Utility or reference type app; no violence, sexual content, gambling or user-to-user sharing. Answer health or drug questions truthfully: the app records prescription medication. |

## App access (reviewer login)

Select that some functionality is restricted, then add:

- **Username:** `demo@bodyledger.us`
- **Password:** the `DEMO_PASSWORD` you set (enter it only in Play Console)
- **Instructions:**

```text
Sign in with the email and password above. No verification code is needed.
The account holds fictional sample data. Use the tabs at the top for
composition, measurements, photos and GLP-1. Account deletion is under the
account menu > Profile > Delete account. Please do not delete this demo account.
```

Before submitting, run `pnpm seed:demo` against the live database and sign in
once yourself. The demo account has no progress photos; add a few harmless
placeholder images if you want the reviewer to see that screen filled.

## Data safety

**Overview**

| Question                                  | Answer                                                                                          |
| ----------------------------------------- | ----------------------------------------------------------------------------------------------- |
| Collects or shares user data              | Yes                                                                                             |
| All data encrypted in transit             | Yes                                                                                             |
| Account creation method                   | Username and password                                                                           |
| Account deletion URL                      | https://bodyledger.us/delete-account                                                            |
| Delete some data without deleting account | Yes: entries can be deleted in the app. If a URL is required, use https://bodyledger.us/privacy |

**Data types.** For each: collected **yes**, shared **no**, not processed
ephemerally.

| Category           | Type          | What it covers                          | Required or optional | Purposes                                                             |
| ------------------ | ------------- | --------------------------------------- | -------------------- | -------------------------------------------------------------------- |
| Personal info      | Name          | Account name                            | Required             | App functionality, Account management                                |
| Personal info      | Email address | Sign-in, confirmation, password reset   | Required             | App functionality, Account management, Fraud prevention and security |
| Personal info      | User IDs      | Internal account ID                     | Required             | App functionality, Account management                                |
| Personal info      | Other info    | Birthday, height, sex                   | Optional             | App functionality                                                    |
| Health and fitness | Health info   | GLP-1 medication, dose, injection site  | Optional             | App functionality                                                    |
| Health and fitness | Fitness info  | Weight, composition, measurements, goal | Optional             | App functionality                                                    |
| Photos and videos  | Photos        | Progress photos                         | Optional             | App functionality                                                    |

**Not shared:** Netlify, Neon and Resend process data on your behalf, which
Google treats as service providers rather than sharing.

**Confirm:** the app also stores IP address and browser details with sign-in
sessions and rate limits, for security. It does not derive location from them,
so no location type is declared here. Check Google's current guidance on whether
it wants IP addresses declared under another type.

## Health apps declaration

Select the features that match:

- **Nutrition and weight management** (weight and body composition)
- **Activity and fitness** (body measurements and goals)
- **Medication and treatment management**, under the medical group, for the
  GLP-1 log (**confirm** the exact wording in the form)

It is not a regulated medical device. Choosing a medical category is consistent
with registering an organization account.

## Graphics still needed

- App icon, 512 × 512: `store/play-icon-512.png`
- Feature graphic, 1024 × 500: not made yet
- At least two phone screenshots: take them signed in to the demo account
