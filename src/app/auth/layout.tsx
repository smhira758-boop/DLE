export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main id="main" className="relative min-h-[calc(100dvh-4rem)] overflow-hidden">
      <div className="relative container-page flex justify-center py-14 sm:py-20">
        <div className="w-full max-w-[440px]">{children}</div>
      </div>
    </main>
  );
}
