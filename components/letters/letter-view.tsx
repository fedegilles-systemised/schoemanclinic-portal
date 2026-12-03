import { formatDate } from "@/lib/format";
import type { Letter } from "@/lib/data/letters";
import { SECTIONS } from "@/lib/letters/sections";

/** A letter as it reads. A signed one shows the names copied in when it was signed. */
export function LetterView({ letter, patientName }: { letter: Letter; patientName: string }) {
  const { content } = letter;
  const signed = letter.status === "signed";
  return (
    <article className="flex max-w-[72ch] flex-col gap-5 rounded-card border border-surface-border bg-surface-raised p-8">
      <header className="type-body flex flex-col gap-3">
        <p>{formatDate(letter.letterDate)}</p>
        <p className="whitespace-pre-line">
          {signed ? letter.recipientName : patientName}
          {letter.recipientAddress ? `\n${letter.recipientAddress}` : ""}
        </p>
      </header>
      {content.greeting ? <p className="type-body">{content.greeting}</p> : null}
      {SECTIONS.filter((section) => content[section.key]).map((section) => (
        <section key={section.key} className="flex flex-col gap-1.5">
          {section.heading ? <h2 className="type-card-title">{section.heading}</h2> : null}
          <p className="type-body whitespace-pre-wrap">{content[section.key]}</p>
        </section>
      ))}
      <footer className="type-body flex flex-col">
        <p className="mb-3">Regards,</p>
        <p>{signed ? letter.signerName : letter.authorName}</p>
        {content.qualifications ? <p>{content.qualifications}</p> : null}
        {signed && letter.signerJobTitle ? <p>{letter.signerJobTitle}</p> : null}
        {signed && letter.signerGmcNumber ? <p>GMC {letter.signerGmcNumber}</p> : null}
      </footer>
    </article>
  );
}
