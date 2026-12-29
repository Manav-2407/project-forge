# Publishing a Forge project

## Current static export

1. Open the project in Forge.
2. Open **Publish Studio**.
3. Complete the release checklist.
4. Choose **Download HTML**.
5. Open the downloaded file locally to inspect it before sharing.

The export combines the project's `index.html` and `styles.css` into one standalone HTML file with local CSS and classic JavaScript bundled.

## What this export supports

- Static HTML and CSS.
- Client-side interactions already written directly in the HTML.
- Relative assets only when they are embedded or otherwise made available to the page.

## What it does not include

- React, TypeScript or JSX compilation.
- Server-side code or API routes.
- Database connections, authentication or secret credentials.
- Automatic hosting, custom domains, deployment history or rollback.

## Preparing the Forge application for GitHub Pages

The repository includes a manual-only GitHub Actions deployment workflow. It does not publish automatically when code is pushed or merged.

To publish the Forge application:

1. Review and merge the development pull request into `main`.
2. In the repository's **Settings → Pages**, select **GitHub Actions** as the build and deployment source.
3. Open **Actions → Publish Forge to GitHub Pages**.
4. Select **Run workflow** on the `main` branch.
5. After the workflow succeeds, use the deployment URL shown by GitHub Actions.

**Public-release gate:** GitHub Pages makes the application publicly accessible. Get the repository owner's and, where appropriate, a parent/guardian's approval before merging and running the deployment. Do not add API keys or other secrets to the frontend; browser code is public.

## Before publishing publicly

- Review the source for private information and credentials.
- Confirm you have permission to use images, fonts and other assets.
- Test links and interactions.
- Check the layout on a phone as well as a desktop.
- Use a static hosting provider that you or your parent/guardian have permission to manage.

Forge currently exports files; it does not create a hosting account or publish user-created sites on your behalf. No paid hosting or metered services are enabled by this prototype.
