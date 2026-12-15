import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// GitHub Pages 주소(https://awesomeyelim.github.io/PowerSearchEngine) 아래에서 열리므로 base 를 맞춘다
export default defineConfig({
  base: "/PowerSearchEngine/",
  plugins: [react()],
  // 당근 프록시가 localhost:3000 만 허용하므로 포트를 CRA 때와 같게 두고, 3000 이 쓰이고 있으면 다른 포트로 옮기지 않고 멈춘다
  server: { port: 3000, strictPort: true },
  // gh-pages -d build 가 그대로 쓰도록 출력 폴더를 CRA 때와 같게 둔다
  build: { outDir: "build" },
});
