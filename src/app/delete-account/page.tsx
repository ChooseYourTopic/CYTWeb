import type { Metadata } from "next";
import Link from "next/link";
import { SiteHeader } from "@/components/layout/SiteHeader";

// Public: app stores require a page that explains how to delete an account.
export const metadata: Metadata = {
  title: "Delete your account · ChooseYourTopic",
  description: "How to ask ChooseYourTopic to delete your account, what is deleted and what is kept.",
};

const SECTIONS: { title: string; body: React.ReactNode }[] = [
  {
    title: "How to ask",
    body: (
      <>
        Sign in and open a{" "}
        <Link href="/support" className="text-brand hover:underline">
          support ticket
        </Link>{" "}
        with the subject &ldquo;Delete my account&rdquo;. We may contact you to confirm it&apos;s you. We delete the
        account within 30 days of confirming, and cancel any active plan.
      </>
    ),
  },
  {
    title: "What we delete",
    body: "Your name, nickname, email, phone number and password; your sign-ins, linked Google account and API keys; and the topics you own.",
  },
  {
    title: "What we keep",
    body: "Posts you made in other people's communities stay, shown as “Deleted user”. We also keep the payment and tax records the law requires, for as long as it requires.",
  },
];

export default function DeleteAccountPage() {
  return (
    <main className="mx-auto max-w-[1180px] px-6 pb-24">
      <SiteHeader />
      <section className="mx-auto mt-12 max-w-[640px]">
        <h1 className="text-[28px] font-bold tracking-[-0.5px]">Delete your ChooseYourTopic account</h1>
        {SECTIONS.map((s) => (
          <div key={s.title} className="mt-6">
            <h2 className="text-[17px] font-semibold text-ink">{s.title}</h2>
            <p className="mt-1.5 text-[14.5px] leading-relaxed text-mut">{s.body}</p>
          </div>
        ))}
      </section>
    </main>
  );
}
