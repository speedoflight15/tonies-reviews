# Tonies reviews

An independent website with reviews of Tonies for the Toniebox. To see it, open
`index.html` in a browser. There is nothing to install.

## Add a review

Open `reviews.js`, copy one block from `{` to `},`, and change the words.

## Visitor reviews

1. In Supabase, run `database.sql` once in the SQL Editor.
2. Put the project URL and publishable key in `config.js`. Never use a secret key.
3. To approve a review, open the `reviews` table in Supabase's Table Editor and
   change its `status` from `pending` to `approved`.

## Files

- `config.js`: the connection to Supabase
- `database.sql`: sets up the database
- `reviews.js`: the reviews
- `tonies.js`: the names offered in the review form
- `index.html`: the page's content
- `style.css`: colors and layout
- `app.js`: search, filters and sorting
