import { createServer } from "http";
import { getDefaultAutoSelectFamily, setDefaultAutoSelectFamily } from "net";
import { OnePasswordConnect } from "../src";

test("listVaults reaches an IPv4-only localhost server", async () => {
    const server = createServer((_request, response) => {
        response.setHeader("Content-Type", "application/json");
        response.end("[]");
    });
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
    const previous = getDefaultAutoSelectFamily();
    try {
        // Reproduce Node 18's single-address default.
        setDefaultAutoSelectFamily(false);
        const address = server.address();
        if (!address || typeof address === "string") {
            throw new Error("Expected a TCP address");
        }
        const op = OnePasswordConnect({
            serverURL: `http://localhost:${address.port}`,
            token: "testToken",
            keepAlive: true,
        });
        expect(await op.listVaults()).toEqual([]);
    } finally {
        setDefaultAutoSelectFamily(previous);
        await new Promise<void>((resolve) => server.close(() => resolve()));
    }
});
