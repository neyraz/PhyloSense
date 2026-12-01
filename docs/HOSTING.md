# Hosting PhyloSense on GitHub Pages and installing it as an app

PhyloSense is one HTML file (`index.html`). Hosting it on GitHub Pages gives it a web address, lets Microsoft Edge or Google Chrome install it as an app, and lets the installed app open without internet. You need a free GitHub account; no command line is needed.

## 1. Create the repository

1. On github.com, click **+** (top right) and then **New repository**.
2. Name it `PhyloSense`, choose **Public** and leave *Add a README* unticked (this folder has one).
3. Click **Create repository**.

## 2. Upload the files

GitHub's upload page takes up to 100 files at a time and files up to 25 MB each, so upload in two rounds:

1. On the new repository page, click **uploading an existing file** (later: **Add file → Upload files**).
2. **Round 1**: drag everything from the unzipped `PhyloSense-github` folder *except* the `source` folder: `index.html`, `manifest.webmanifest`, `sw.js`, `favicon.ico`, `.nojekyll`, `README.md`, `LICENSE`, `CITATION.cff`, `CHANGELOG.md` and the `assets` and `docs` folders. Click **Commit changes**.
3. **Round 2**: upload the `source` folder the same way and commit.

Folders keep their structure when you drag them in Edge or Chrome. If Windows hides `.nojekyll`, that is fine: it only tells GitHub not to process the files and is not essential.

## 3. Turn on GitHub Pages

1. In the repository, open **Settings**, then **Pages** (under *Code and automation*).
2. Under **Build and deployment → Source**, choose **Deploy from a branch**.
3. Choose the branch **main** and the folder **/ (root)**, then click **Save**.
4. After a minute or two the app is live at `https://<your-user-name>.github.io/PhyloSense/` (the Pages settings show the address). If your user name is not `neyraz`, change the address near the top of `README.md` and in `CITATION.cff`.
5. If the address shows **404 File not found**, check the folder in step 3: it must be **/ (root)**, because `index.html` is at the top of the repository. With **/docs** GitHub publishes only the guide folder, which has no `index.html`. Change it, click **Save**, and reload after the next green tick in the **Actions** tab.

## 4. Add the preview picture

When someone shares a link to the repository, sites show a preview picture. In **Settings → General → Social preview**, click **Edit → Upload an image…** and choose `assets/social-preview.png` (1280 × 640 pixels, under 1 MB).

## 5. Install it as an app

**From PhyloSense itself**: open the PhyloSense address and click **Install PhyloSense** on the Home screen (the button appears when the browser allows installing).

**Microsoft Edge**: open the PhyloSense address. Click the *App available* icon in the address bar and then **Install**, or open the **… (Settings and more)** menu, choose **Apps** (under **More tools** in newer versions) and then **Install this site as an app**. PhyloSense then has its own window, appears in the Start menu and can be pinned to the taskbar. Installed apps are listed at `edge://apps`, where you can also uninstall them.

**Google Chrome**: click the install icon at the right end of the address bar.

**Opening files with the app.** The installed app registers itself for `.phylosense` session files and for FASTA (`.fasta`, `.fa`, `.faa`, `.fna`…) and tree files (`.nwk`, `.newick`, `.tre`, `.tree`, `.treefile`, `.nex`, `.nexus`). Double-click such a file, or right-click it and choose **Open with → PhyloSense**; the first time, the browser asks whether PhyloSense may open that kind of file. Sessions opened this way are saved back to the same file with **Save**. When PhyloSense is already open, the file opens in a new session tab of the same window.

**Double-click session files (`.html`).** *Save* can also make a double-click file: a copy of PhyloSense with the session inside. It opens in the web browser on any computer, installed or not; it does not need GitHub. The installed app does not register itself for `.html` files (that would take over every web page on the computer), so open such files with a double-click, or with **Open…** in the app.

On computers managed by an IT department, installing web apps may be switched off. PhyloSense then still works in a normal browser tab, or as the downloaded `index.html` file.

## 6. Offline use and updates

The installed app keeps a copy of itself, so it opens without internet; only *Search*, *Fetch*, *Get taxonomy*, *BLAST* and *Protein domains* need a connection. To publish a new version, upload the new `index.html` (**Add file → Upload files**, then **Commit changes**). The app always tries the internet first, so the new version appears the next time it is opened online.

## Using it without GitHub

Double-click `index.html`: everything works, offline included, also several session tabs and both kinds of session file. Installing as an app needs a web address (the GitHub Pages site, or any other web server that serves the folder).
