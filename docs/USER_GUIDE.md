# User guide

## Requesters

No account is needed.

1. **Submit**: open the home page (`/`), fill in the form and submit it.
2. **Keep your reference**: the confirmation page (`/submitted`) shows a reference number
   under "Keep this number". You need it, with your email address, to look the request up.
3. **Check status**: open `/status`, enter the reference and the email you used, and read
   the current status and any response. If nothing matches you will see "We found no
   request with these details."

## Officers

1. **Sign in** at `/login` with your officer account.
2. **List, search and filter** requests at `/requests`. When nothing matches, the list
   shows "No requests found".
3. **Handle** a request: open it (`/requests/:reference`) and set its status to in progress.
4. **Respond**: write the response; the requester sees it on the status page.
5. **Close** a request once it is resolved.
6. **Reopen** a closed request if more work is needed.

## Administrators

Administrators sign in at `/login` like officers and can also:

- View the **dashboard** at `/dashboard` (request counts and status overview).
- Manage **officer accounts** at `/officers`: create, edit and deactivate officers.
- Issue a **temporary password** when creating an officer or resetting one; the officer
  should change it after signing in.

Officers who open administrator pages see "You do not have access".
