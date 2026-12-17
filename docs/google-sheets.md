# Google Sheets and Drive

The extension sends new messages and comments to an Apps Script that belongs to you.

1. Create or open a Google Sheet, then choose **Extensions > Apps Script**.
2. Delete the sample code, paste [`google-sheets/Code.gs`](../google-sheets/Code.gs) and save.
3. On the extension's settings page click **Create and copy secret**.
4. In Apps Script open **Project Settings > Script properties**, add a property named `SECRET` and paste the secret as its value.
5. Click **Deploy > New deployment**, choose **Web app**, and set **Execute as: Me** and **Who has access: Anyone**. Approve the access Google asks for.
6. Copy the web app address (it ends with `/exec`) to the settings page.
7. Optional: paste the link of a Drive folder. Every person then also gets a `.md` file there, in a subfolder named after the inbox.
8. Tick **Write to Google Sheets**, click **Test connection**, then **Save settings**.

"Anyone" means anyone who knows the address can call the script, but it refuses every request without the secret. Keep both private.

The script creates two tabs, `Messages` (one row per person, updated) and `Comments` (one row per comment). On the first run only comments on posts active in the last 7 days are written.

After changing the script, use **Deploy > Manage deployments > Edit > New version**. The address stays the same.
