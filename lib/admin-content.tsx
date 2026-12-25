"use client";
import { useState } from "react";
import { formData, localInput as local, upload } from "./client";

export function ArticlesAdmin({ articles, action, message, open }: { articles: any[]; action: any; message: any; open?: string }) {
  const [edit, setEdit] = useState<any>(articles.find((a) => a.slug === open) || null);
  const [busy, setBusy] = useState(false);
  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <h2>Articles ({articles.length})</h2>
        <button type="button" className="adminBtn primary" onClick={() => setEdit({})}>
          New article
        </button>
      </div>
      {edit && (
        <form
          key={edit.id || "new"}
          className="formGrid"
          onSubmit={async (e) => {
            e.preventDefault();
            const f = e.currentTarget,
              v = formData(f),
              fd = new FormData(f);
            setBusy(true);
            try {
              const file = fd.get("file") as File;
              const photo = file?.size ? await upload(file) : edit.photo || "";
              if (
                await action(
                  {
                    action: "article",
                    id: edit.id,
                    title: v.title,
                    slug: v.slug,
                    category: v.category,
                    excerpt: v.excerpt,
                    body: v.body,
                    photo,
                    published: fd.has("published"),
                    publish_at: v.publish_at ? new Date(v.publish_at).toISOString() : null,
                  },
                  "Article saved.",
                )
              )
                setEdit(null);
            } catch (err: any) {
              message(err.message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {[
            ["title", "Title", true],
            ["slug", "Web address (optional)", false],
            ["category", "Topic", true],
            ["excerpt", "Summary for search results", false],
          ].map(([k, l, r]: any) => (
            <label key={k}>
              {l}
              <input name={k} required={r} defaultValue={edit[k] || ""} />
            </label>
          ))}
          <label>
            Article text
            <textarea name="body" required rows={12} defaultValue={edit.body || ""} />
            <small>Start a line with ## for a heading or - for a list. Links: [text](https://…)</small>
          </label>
          <label>
            Photo
            <input type="file" name="file" accept="image/png,image/jpeg,image/webp" />
          </label>
          <label>
            Publish from
            <input type="datetime-local" name="publish_at" defaultValue={local(edit.publish_at)} />
          </label>
          <label className="check">
            <input type="checkbox" name="published" defaultChecked={edit.published} /> Published
          </label>
          <div className="adminActionBar">
            <button className="adminBtn primary" disabled={busy}>
              Save article
            </button>
            <button type="button" className="adminBtn" onClick={() => setEdit(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}
      {articles.map((a) => (
        <article className="adminSubCard" key={a.id}>
          <div className="adminRowHeader">
            <h3>{a.title}</h3>
            <span className={"adminBadge " + (a.published ? "success" : "neutral")}>
              {!a.published ? "draft" : Date.parse(a.publish_at) > Date.now() ? "scheduled" : "published"}
            </span>
          </div>
          <button type="button" className="adminBtn" onClick={() => setEdit(a)}>
            Edit
          </button>
        </article>
      ))}
    </section>
  );
}

export function ContactInbox({ contacts, action }: { contacts: any[]; action: any }) {
  return (
    <section className="adminCard">
      <div className="adminCardHead">
        <h2>Contact and abuse messages ({contacts.filter((m) => !m.handled).length} open)</h2>
      </div>
      {!contacts.length && <p className="adminEmpty">No messages yet.</p>}
      {contacts.map((m) => (
        <article className="adminSubCard" key={m.id}>
          <div className="adminRowHeader">
            <h3>{m.name}</h3>
            <span className={"adminBadge " + (m.kind === "abuse" ? "danger" : "neutral")}>{m.kind}</span>
            {m.handled && <span className="adminBadge success">handled</span>}
          </div>
          <p className="adminMetaLine">
            <a href={"mailto:" + m.email}>{m.email}</a> · {new Date(m.created).toLocaleString()}
          </p>
          <p>{m.message}</p>
          <button
            type="button"
            className="adminBtn"
            onClick={() =>
              action(
                { action: "handleContact", id: m.id, handled: !m.handled },
                m.handled ? "Message reopened." : "Message marked handled.",
              )
            }
          >
            {m.handled ? "Reopen" : "Mark handled"}
          </button>
        </article>
      ))}
    </section>
  );
}
