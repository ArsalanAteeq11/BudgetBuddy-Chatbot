import { Chat } from "@/components/Chat";
import { Header } from "@/components/Header";

export default function Home() {
  return (
    <>
      <Header />
      <main className="main">
        <Chat />
      </main>
    </>
  );
}
