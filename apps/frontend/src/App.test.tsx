import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { useAuth, useClerk } from "@clerk/react";
import { App } from "./App.tsx";

vi.mock("@clerk/react", () => ({ useAuth: vi.fn(), useClerk: vi.fn() }));

const mockClerk = (status: ReturnType<typeof useClerk>["status"]) => {
  vi.mocked(useClerk).mockReturnValue({ status } as ReturnType<typeof useClerk>);
  vi.mocked(useAuth).mockReturnValue({ isLoaded: false } as ReturnType<typeof useAuth>);
};

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("App", () => {
  it("Clerk の読み込み中は、何も表示しない", async () => {
    mockClerk("loading");
    await act(async () => root.render(<App />));
    expect(container.innerHTML).toBe("");
  });

  it("Clerk の読み込みに失敗したら、500 画面を表示する", async () => {
    mockClerk("error");
    await act(async () => root.render(<App />));
    await vi.waitFor(() => {
      expect(container.querySelector("h1")?.textContent).toBe("エラーが発生しました");
    });
  });
});
