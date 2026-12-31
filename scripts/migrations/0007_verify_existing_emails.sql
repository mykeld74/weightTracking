-- Sign-in now requires a confirmed email address. Accounts created while signup
-- was invite-only proved their address by opening the invitation, so mark them
-- confirmed. Run once, before deploying open signup.
UPDATE "user" SET email_verified = true WHERE email_verified = false;
