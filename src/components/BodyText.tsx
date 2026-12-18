// Keep short lines on phones free of stretched spaces and automatic hyphens.
export default function BodyText({
  paragraphs,
}: {
  paragraphs: readonly string[];
}) {
  return (
    <div className="grid gap-4 text-left font-sans text-[14px] leading-6 text-pretty md:text-justify md:text-[15px] md:leading-7 md:hyphens-auto">
      {paragraphs.map((paragraph) => (
        <p key={paragraph}>{paragraph}</p>
      ))}
    </div>
  );
}
