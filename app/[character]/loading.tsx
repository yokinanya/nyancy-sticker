export default function CharacterLoading() {
  return (
    <div className="page-shell flex max-w-7xl flex-col gap-5" aria-live="polite">
      <div className="toolbar h-32 animate-pulse" />
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 lg:grid-cols-7">
        {Array.from({ length: 14 }, (_, index) => (
          <div key={index} className="sticker-tray aspect-square animate-pulse" />
        ))}
      </div>
    </div>
  );
}
