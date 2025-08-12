'use client';

export default function PrototypeLoadingDisplay() {
  return (
    <div className="min-h-screen bg-white flex items-center justify-center">
      <div className="animate-spin h-10 w-10 border-3 border-neutral-200 border-t-neutral-900 rounded-full"></div>
    </div>
  );
}