# TripTales

A travel-journal application in development. Email authentication, trip management, photo memories, travel maps, and optional public sharing are available once Supabase is configured.

## Getting started

Use Node.js 22.12 or newer.

```powershell
npm install
```

### Configure Supabase authentication

1. Create a Supabase project and enable the email provider under **Authentication**. Keep email confirmation enabled.
2. Under **Authentication > URL Configuration**, set the Site URL to `http://localhost:5173` for local development. Add `http://localhost:5173/login` and `http://localhost:5173/reset-password` to the redirect allow list. If Vite uses another origin or port, add the matching URLs instead.
3. Find the project URL and publishable key in the Supabase project's Connect dialog or API key settings. In the PowerShell terminal that will start Vite, set:

   ```powershell
   $env:VITE_SUPABASE_URL = 'your Supabase project URL'
   $env:VITE_SUPABASE_PUBLISHABLE_KEY = 'your Supabase publishable key'
   npm run dev
   ```

   These settings last only for that terminal session. Restart Vite after changing them. The publishable key is intended for browser use; **never use a secret or service-role key** here.
4. Register with an email address, open the confirmation link on the same computer, and sign in. The reset-password flow also uses an email link. Supabase's default email service is rate-limited and intended for testing; configure custom SMTP for production.

### Set up private trips

In the Supabase dashboard, open **SQL Editor**, create a new query, and run the contents of [the trips migration](supabase/migrations/20261231120000_create_trips.sql) once. It creates the trips table, grants the authenticated role only the required operations, and applies owner-only row-level security policies. It is intended for a project that does not already have a `public.trips` table; if one exists, review it rather than running this migration over it. Running SQL manually does not record it in Supabase's migration history; reconcile the history before using the Supabase CLI to apply migrations.

After running the migration, sign in and create a trip from the dashboard. Each trip can have a title, destination, optional dates and description. Trips are private by default. Deleting a trip is permanent.

### Set up private photo memories

After applying the trips migration, run [the photo memories migration](supabase/migrations/20261231133000_create_photo_memories.sql) once in the Supabase SQL Editor. It creates a private `trip-photos` bucket, a memories table, and owner-only database and storage policies. It is intended for a project without an existing `public.memories` table or `trip-photos` bucket. As with the trips migration, manual execution is not recorded in Supabase's migration history.

Open a trip from the dashboard and click **Add photos** to add JPEG, PNG, or WebP photos up to 5 MB each, and add or edit captions, locations, and dates. The same optional details apply to every image selected in one upload. Photo files retain their original metadata, including any location embedded by the camera.

Remove all photo memories before deleting a trip or its user account. Deleting a memory removes its photo first; if a connection fails partway through, the memory may remain without a photo and can be removed again. Failed uploads can also leave a memory without a photo; remove that memory before retrying. Storage and database operations are separate, so interruptions or simultaneous requests can require manual cleanup. Review any existing storage policies to ensure none grants broader access to the bucket.

### Set up travel maps

After applying the trips migration, run [the trip maps migration](supabase/migrations/20261231140000_create_trip_maps.sql) once in the Supabase SQL Editor. It creates an owner-only map table; it is intended for a project without an existing `public.trip_maps` table. As with the other migrations, SQL Editor does not record this execution in Supabase's migration history.

The stop form stays hidden until needed: use **Add a stop** (choosing a search result or clicking the map also opens it). Once a trip has stops, use **Show visited places** to see or remove them. The map zooms to your saved places; after moving around, use **Zoom to my places** to return.

Search for a place and choose a result, click the map, or enter coordinates to add a stop. Selecting a result fills the stop form; click **Add stop** to save it. Up to 200 stops may be saved per trip. Previously imported GPX tracks and waypoints remain visible and can be removed; new GPX imports are no longer available.

Dashed straight lines connect manually added stops in the order they were added; they are visual connections, not roads or recorded routes. GPX waypoints are not included in these connections, and recorded GPX tracks appear separately.

With two or more manual stops, a suggested driving route automatically replaces the dashed lines on both the owner's map and public stories; the dashed lines remain while it loads or if it fails. Opening or changing such a trip sends the stop coordinates (not names) and the viewer's IP address to the routing provider; the route is not saved. Development uses the public [OSRM demo server](https://github.com/Project-OSRM/osrm-backend/wiki/Api-usage-policy), which is not meant for production. For a deployed site, set `VITE_ROUTING_URL` to an OSRM-compatible route endpoint you are allowed to use; without it, the map reports that routing is not configured and only dashed lines are shown.

If you temporarily configure the OSRM demo for limited testing, its policy allows at most one request per second and prohibits heavy use. This app does not enforce a site-wide limit across visitors. Use an appropriate authorized service before opening the site to unrestricted traffic.

The original GPX file, timestamps, elevation, and other metadata are not saved; track coordinates and stop names are stored in Supabase. Trip map access is restricted by row-level security, but the two-user privacy test is still pending; use non-sensitive sample data until that test is complete. Existing photo location text is not automatically placed on the map.

The detailed map requires internet access and uses OpenStreetMap tiles by default. The tile provider receives the user's IP address and the approximate area viewed, which may reveal the area of a saved trip. Search terms and the user's IP address are sent to the configured place-search provider. Do not search for confidential information. The GPX file and stop names are not sent to these providers. The bundled Natural Earth outlines remain visible if tiles fail to load. Notices for the bundled map packages are in [map-licenses.txt](public/map-licenses.txt).

Set `VITE_MAPTILER_API_KEY` before starting Vite or building to use [MapTiler place search](https://docs.maptiler.com/cloud/api/geocoding/). This browser key is public: restrict it to your website's origin in MapTiler, use a separate development key, and do not put secret keys in frontend variables. MapTiler receives search text and IP addresses; its free plan has usage limits and terms.

Without a MapTiler key, `VITE_PLACE_SEARCH_URL` selects a Photon-compatible `/api/` endpoint you operate or are authorized to use. For occasional local development searches only, TripTales otherwise uses the [Photon demo server](https://github.com/komoot/photon#demo-server), which is not suitable for regular or production use. Without either provider, production search is unavailable. `VITE_MAP_TILE_URL` can optionally select another compatible tile provider; check its terms and update attribution when changing providers. The default OpenStreetMap tile server is best-effort and subject to its [usage policy](https://operations.osmfoundation.org/policies/tiles/); use an appropriate provider when usage grows.

For deployment, set the same two environment variables in the hosting provider and add the deployed `/login` and `/reset-password` URLs to Supabase's redirect allow list. Set the production Site URL appropriately. These values are included in the frontend build.

### Enable public sharing

After applying all three migrations above, run [the public sharing migration](supabase/migrations/20270101120000_public_trip_sharing.sql) once in Supabase SQL Editor **before deploying the updated app**. Existing trips remain private. The migration requires the private `trip-photos` bucket and Supabase's `storage.allow_only_operation(text)` helper; it fails rather than weakening storage restrictions if either is missing. Do not remove that check or use a public bucket. Manual SQL Editor execution is not recorded in migration history. Review all existing database and storage policies: additional permissive policies can expose private content or permit operations beyond these migrations.

After the sharing migration, run [the traveler profiles migration](supabase/migrations/20270102120000_traveler_profiles.sql) once in Supabase SQL Editor before deploying the updated app. It creates traveler profiles, a private avatar bucket, and public-only trip listing functions. It also creates placeholder profiles for existing trip owners; their public trips are shown as “Traveler” until they set their name. Manual SQL Editor execution is not recorded in migration history. Review other existing storage policies to ensure they cannot grant broader access to the avatar bucket.

After both migrations, run [the public photo download fix](supabase/migrations/20270102140000_fix_public_photo_downloads.sql) in Supabase SQL Editor. Hosted Supabase may check object information before serving a download, so this permits that check as well as downloading, but only for photos associated with public trips and the current avatars of public travelers. It also allows visitors to retrieve metadata for those objects; it does not grant listing or signed-URL creation. The migration requires both buckets to remain private and the `storage.allow_any_operation(text[])` helper. Manual SQL execution is not recorded in migration history.

On the dashboard, enter your name and optionally choose a profile picture. Your name and picture are shown publicly when you have a public trip; the original picture's metadata and its storage path (which includes your account ID) may be visible. To change your name, select the edit icon beside it on the dashboard or your public traveler page. Select your profile picture to view or change it; other visitors can view it but cannot edit it. Choose **Add your trip** and select private or public in the trip form; edit the trip to change this choice later. Existing trips retain their previous visibility. Public trips appear grouped by traveler under **Explore**; each traveler and trip has a public link. Only the owner can edit a trip. A public story includes all trip details, photos and original photo metadata, map coordinates, and subsequent changes. Public photo paths include the owner's account ID. Previously downloaded files or copied information cannot be recalled. Remove sensitive content before publishing.

Choose **Read story** to see a public trip's memories. A traveler's initial is shown when they have not added a profile picture; an exclamation mark indicates that their picture could not be loaded. Select the initial for details.

Remove the profile picture before deleting an account. Storage and database operations are separate; an interrupted upload or failed cleanup can leave an unused file in the private avatar bucket that may need manual removal.

The public map displays saved tracks and can request suggested driving routes between manual stops as described above. Map tiles reveal the area viewed and the visitor's IP address to the tile provider.

Before sharing real data, verify the sharing, profiles, and photo download migrations in the actual Supabase project with non-sensitive sample data: check a private trip, its memories, map and photos cannot be read from a second account or a signed-out browser; publish it and check both can view them but cannot edit; make it private and check fresh reads and downloads are denied. Check that an avatar is readable by others only while its owner has a public trip. Also verify a non-owner cannot create signed photo or avatar URLs or list their storage objects. Existing signed URLs or previously downloaded copies may remain usable. This database and storage access test has not yet been performed.

The dashboard route guard is a user-interface control, not a database security boundary. The trips table relies on its database grants and row-level security policies; future user data and storage must also have appropriate policies.

Open the local URL printed by Vite. To type-check and create a production build, run `npm run build`. To serve that build locally, run `npm run preview`.

Run the GPX and map-data tests with `npm test`.

The landing page uses externally hosted fonts and photographs, so those assets require an internet connection.
