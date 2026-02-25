import ChatPanel from "@/components/ChatPanel";
import ArtifactPanel from "@/components/ArtifactPanel";

export default function Home() {
  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground p-4 gap-4">
      {/* Left Panel: The Meeting Room (40%) */}
      <div className="w-[40%] h-full flex flex-col glass-panel rounded-2xl overflow-hidden relative">
        <ChatPanel />
      </div>

      {/* Right Panel: The Whiteboard (60%) */}
      <div className="w-[60%] h-full flex flex-col glass-panel rounded-2xl overflow-hidden relative">
        <ArtifactPanel />
      </div>
    </div>
  );
}
