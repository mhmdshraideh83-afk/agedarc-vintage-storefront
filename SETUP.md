# ARCHIVE storefront

An original, responsive vintage streetwear storefront with a private admin studio. Product photos are uploaded as real JPG, PNG, or WebP files from the device to Supabase Storage. Customers submit delivery details to create orders in Supabase, then can continue the conversation in WhatsApp. The admin can add, edit, or remove products and review orders or update their status.

## Files

- `index.html`, `styles.css`, `app.js` — storefront and admin studio
- `config.js` — public project URL/key and the configured admin email
- `supabase.sql` — product and order tables, row access rules, and image bucket policies

## Connect Supabase

1. `config.js` is connected to the Supabase project URL and publishable key. The products table, orders table, row access rules, and image bucket are already set up in the connected project.
2. In Supabase Authentication → Users, create or invite the configured admin email. The user sets the sign-in password there; it is never stored in the website files.
3. The website checks that admin email, and database policies allow only that account to manage products and read/update orders. Customers can submit orders, but cannot read other customers' orders.
4. Never put a `service_role` or secret key in a browser app.
5. Open the deployed site and choose **PRODUCTS** or **ORDERS** in the admin studio. Add a piece and upload a photo from your device, or review an order and change its status.

The configured admin email is used as the allowed account in the UI and SQL policies. The password remains managed by Supabase Auth. Order confirmations and store contact links use the configured WhatsApp number.

## Publishing

This is a static frontend connected to Supabase and hosted by GitHub Pages. Set your Supabase Auth site's allowed redirect URLs to the published domain. The publishable key is intended for browser use; row-level and storage policies restrict product edits, order management, and image uploads to the configured email. Replace the allowed email in both `config.js` and `supabase.sql` if the admin account changes.

## Notes

- New product records start without an image until a real photo is uploaded from the admin form.
- Customer orders use cash on delivery; the admin can track new, confirmed, preparing, shipped, completed, or cancelled status.
- Images are limited to 8 MB and JPG, PNG, or WebP.
- Prices are shown in JOD.
- The display name, descriptions, category list, and prices are editable per product. The publishable key in `config.js` is intended for browser use; database policies limit what it can access. A service-role or secret key is not stored in this project.




