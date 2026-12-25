import React, { useEffect, useState } from "react";

const ROLES = ["date", "numeric", "category", "identifier", "text"];

async function api(path, options) {
  const response = await fetch(`/api/datasets${path}`, options);
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.detail || "Something went wrong. Check that the backend is running.");
  return body;
}

// XMLHttpRequest is used here because fetch can't report upload progress.
function send(file, onProgress) {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest();
    const form = new FormData();
    form.append("file", file);
    request.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((e.loaded / e.total) * 100));
    request.onload = () => {
      let body = {};
      try { body = JSON.parse(request.responseText); } catch { /* not JSON */ }
      request.status === 201 ? resolve(body) : reject(new Error(body.detail || "Upload failed."));
    };
    request.onerror = () => reject(new Error("Can’t reach the server."));
    request.open("POST", "/api/datasets");
    request.send(form);
  });
}

export default function DataWorkspace() {
  const [list, setList] = useState([]);
  const [current, setCurrent] = useState(null);
  const [roles, setRoles] = useState({});
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState("");

  function show(dataset) {
    setCurrent(dataset);
    setRoles(Object.fromEntries((dataset?.columns ?? []).map((c) => [c.name, c.role])));
  }

  // Runs one action with shared loading and error handling, then refreshes the list.
  async function run(label, action) {
    setBusy(label);
    setMessage("");
    try {
      await action();
      setList(await api(""));
    } catch (error) {
      setMessage(error.message);
    }
    setBusy("");
  }

  useEffect(() => { run("Loading datasets…", async () => {}); }, []);

  function choose(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) return setMessage("Choose a file ending in .csv.");
    if (file.size > 5 * 1024 * 1024) return setMessage("The file is larger than 5 MB.");
    run("Uploading…", async () => show(await send(file, (p) => setBusy(`Uploading… ${p}%`))));
  }

  const confirm = () => run("Saving…", async () => {
    show(await api(`/${current.id}/columns`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(roles),
    }));
    setMessage("Column types saved.");
  });

  const remove = (item) => window.confirm(`Delete ${item.name}?`) && run("Deleting…", async () => {
    await api(`/${item.id}`, { method: "DELETE" });
    if (current?.id === item.id) show(null);
  });

  return (
    <>
      <section className="panel">
        <h2>Add data</h2>
        <p><label>CSV file (up to 5 MB) <input type="file" accept=".csv" onChange={choose} disabled={!!busy} /></label></p>
        <div className="actions">
          <button className="button" disabled={!!busy}
            onClick={() => run("Loading sample…", async () => show(await api("/sample", { method: "POST" })))}>
            Load sample data
          </button>
          <a href="/api/datasets/sample.csv" download>Download sample CSV</a>
        </div>
        <p role="status">{busy || message}</p>
      </section>

      <h2>Your datasets</h2>
      {list.length === 0 && <p>No datasets to show.</p>}
      <ul className="list">
        {list.map((item) => (
          <li key={item.id}>
            <span>{item.name} · {item.row_count} rows · {item.status === "ready" ? "ready" : "needs review"}</span>
            <button disabled={!!busy} onClick={() => run("Opening…", async () => show(await api(`/${item.id}`)))}>Open</button>
            <button disabled={!!busy} onClick={() => remove(item)}>Delete</button>
          </li>
        ))}
      </ul>

      {current && (
        <section className="panel">
          <h2>{current.name}</h2>
          <p>{current.row_count} rows, {current.duplicate_rows} duplicate rows (kept). Check each column type, then confirm. Preview shows up to 10 rows.</p>
          <div className="scroll">
            <table>
              <thead>
                <tr>
                  {current.columns.map((c) => (
                    <th key={c.name} scope="col">
                      {c.name}
                      <select aria-label={`Type of ${c.name}`} value={roles[c.name] ?? c.role}
                        onChange={(e) => setRoles({ ...roles, [c.name]: e.target.value })}>
                        {ROLES.map((role) => <option key={role}>{role}</option>)}
                      </select>
                      <small>{c.missing} missing</small>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {current.preview.map((row, i) => (
                  <tr key={i}>{current.columns.map((c) => <td key={c.name}>{row[c.name] ?? "—"}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
          <button className="button" onClick={confirm} disabled={!!busy}>Confirm column types</button>
          <p role="status">{busy || message}</p>
        </section>
      )}
    </>
  );
}
