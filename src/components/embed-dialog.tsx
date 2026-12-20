import escapeHtml from "escape-html";
import { CopySnippet } from "@/components/custom/blocks/CopyButtonBlock";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { SITE } from "@/lib/markdown";

/** An "Embed" button whose dialog holds the iframe HTML for this page's chart, ready to copy. */
export function EmbedDialog({ path, title, height }: { path: string; title: string; height: number }): React.JSX.Element {
  const code = `<iframe src="${SITE}/embed${path}" title="${escapeHtml(title)}" width="100%" height="${height}" style="border:0" loading="lazy"></iframe>`;
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="outline">Embed</Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Embed this chart</DialogTitle>
          <DialogDescription>
            Paste this HTML into your page or article. The chart updates when OPM publishes new data and links back here.
          </DialogDescription>
        </DialogHeader>
        <CopySnippet value={code} title="HTML" prompt="" className="[&_code_span]:whitespace-pre-wrap [&_code_span]:break-all" />
      </DialogContent>
    </Dialog>
  );
}
