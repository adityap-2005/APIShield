import { useEffect, useRef, useState } from "react";
import { Copy } from "lucide-react";
import { getGatewayPath } from "../../api/gateway";

const route = getGatewayPath("ORG_ID", "PROJECT_ID", "UPSTREAM_ID");
const command = [
  'curl --request GET \\',
  '  --header "x-api-key: ${APISHIELD_API_KEY}" \\',
  '  "${APISHIELD_API_BASE_URL}' + route + '"',
].join("\n");

export default function DashboardPreview() {
  const [copyStatus, setCopyStatus] = useState("");
  const exampleRef = useRef(null);

  useEffect(() => {
    const openLinkedExample = () => {
      if (window.location.hash !== "#how-it-works") return;
      exampleRef.current.open = true;
      exampleRef.current.scrollIntoView({ block: "start" });
    };
    openLinkedExample();
    window.addEventListener("hashchange", openLinkedExample);
    return () => window.removeEventListener("hashchange", openLinkedExample);
  }, []);

  const copyExample = async () => {
    try {
      await navigator.clipboard.writeText(command);
      setCopyStatus("Copied example");
    } catch {
      setCopyStatus("Couldn’t copy. Select the example to copy it.");
    }
  };

  return (
    <details id="how-it-works" className="landing-shell landing-docs" ref={exampleRef}>
      <summary>Gateway request example</summary>
      <figure className="min-w-0 overflow-hidden rounded-lg border border-[#252828] bg-[#101212]">
      <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 px-4 py-3 sm:px-5">
        <span className="text-sm font-semibold text-white">Example gateway request</span>
        <span className="font-mono text-xs text-gray-300">Northwind / Orders API</span>
      </figcaption>
      <div className="grid divide-y divide-white/10">
        <div className="min-w-0 px-4 py-4 sm:px-5">
          <div className="flex items-center justify-between gap-3">
            <span className="font-mono text-xs text-emerald-300">CLIENT → APISHIELD</span>
            <button type="button" className="btn-secondary gap-2 px-2.5 py-1.5 text-xs" onClick={copyExample}>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Copy cURL
            </button>
          </div>
          <pre className="mt-3 whitespace-pre-wrap break-all font-mono text-xs leading-relaxed text-gray-100"><code>{command}</code></pre>
          <p className="mt-2 text-xs leading-relaxed text-gray-300">
            Set the API base URL including <code>/api/v1</code>, set your project key, and replace the three resource IDs.
          </p>
          {copyStatus && <p role="status" className="mt-2 text-xs text-gray-300">{copyStatus}</p>}
        </div>
        <div className="px-4 py-4 sm:px-5">
          <p className="font-mono text-xs text-emerald-300">APISHIELD → UPSTREAM</p>
          <p className="mt-2 text-sm text-gray-200">Integration <strong className="font-semibold text-white">Fulfilment</strong> · Upstream API <strong className="font-semibold text-white">Order status</strong></p>
          <p className="mt-1 break-all font-mono text-xs text-gray-300">GET https://orders.example.test/v1/status</p>
        </div>
        <div className="px-4 py-4 sm:px-5">
          <p className="font-mono text-xs text-emerald-300">RESPONSE · 200 OK</p>
          <pre className="mt-2 whitespace-pre-wrap font-mono text-xs text-gray-100"><code>{'{ "success": true, "data": { "status": "shipped" } }'}</code></pre>
        </div>
      </div>
      </figure>
    </details>
  );
}
