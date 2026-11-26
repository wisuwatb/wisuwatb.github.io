# Handoff notes

Personal resume and portfolio website. Plain HTML, CSS and JavaScript with no build step, hosted on GitHub Pages.

## Where things are
- `content/profile.json` : name, introduction, contact, highlight numbers, resume file
- `content/resume.json` : resume page
- `content/projects.json` : portfolio projects (metrics, article, photos, gallery, background images)
- `assets/uploads/` : images and the resume PDF
- `css/style.css`, `js/app.js` : design and page rendering
- `.pages.yml` : editing forms for https://app.pagescms.org

## Rules when editing
- Everything in this repository is public. Do not add confidential files, client reports or passwords.
- Keep withheld client information withheld. Do not add names, logos, budgets or sales figures that are not already shown.
- Download the latest version from GitHub before editing on a computer, because Pages CMS saves directly to GitHub.
- Article text supports `##` headings, `-` lists, `**bold**`, links and images only.
- In an article, section backgrounds match the heading text exactly. The `My role` heading gets a highlighted box.

## Preview on a computer
Run `python3 -m http.server 4391` in this folder, then open http://localhost:4391
