import { ProductImage } from "@/src/components/atoms/ProductImage/ProductImage";
import type { ArticleBlock, RichText } from "@/src/domain/article";

export function RichTextRuns({ text }: { text: RichText }) {
  return text.map((segment, index) => {
    if (segment.strong) return <strong key={index} className="font-bold">{segment.text}</strong>;
    if (segment.em) return <em key={index}>{segment.text}</em>;
    return <span key={index}>{segment.text}</span>;
  });
}

function Block({ block }: { block: ArticleBlock }) {
  switch (block.kind) {
    case "paragraph":
      return (
        <p className="mt-6 text-base leading-[26px] text-mk-ink first:mt-0">
          <RichTextRuns text={block.text} />
        </p>
      );
    case "chapter":
      return (
        <div className="mt-12 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-t border-mk-line/40 pt-6">
          <div className="max-w-[620px]">
            <p className="text-xs font-bold tracking-[0.1em] text-mk-muted uppercase">{block.kicker}</p>
            <h2 className="mt-2 font-heading text-2xl leading-8 font-bold text-mk-brown">{block.title}</h2>
          </div>
          {block.meta && <p className="pr-2 text-xs font-semibold text-mk-muted">{block.meta}</p>}
        </div>
      );
    case "quote":
      return (
        <blockquote className="mt-6 border-l-2 border-mk-brown pl-6">
          <p className="font-heading text-lg leading-7 font-semibold text-mk-brown sm:text-xl">{block.text}</p>
          <footer className="mt-2 text-xs text-mk-muted">— {block.attribution}</footer>
        </blockquote>
      );
    case "figures":
      return (
        <div className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2">
          {block.figures.map((figure) => (
            <figure key={figure.image.src}>
              <ProductImage src={figure.image.src} alt={figure.image.alt} aspectRatio="4/3" sizes="(min-width: 640px) 348px, 100vw" />
              <figcaption className="mt-3 text-xs leading-5 text-mk-muted">
                <RichTextRuns text={figure.caption} />
              </figcaption>
            </figure>
          ))}
        </div>
      );
    case "steps":
      return (
        <ol className="mt-8 divide-y divide-mk-line/40">
          {block.steps.map((step, index) => (
            <li key={step.title} className="py-6 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-heading text-base font-bold text-mk-brown">
                  {index + 1}. {step.title}
                </h3>
                {step.meta && <p className="pr-0.5 text-xs font-semibold text-mk-muted">{step.meta}</p>}
              </div>
              <p className="mt-2 max-w-[640px] text-sm leading-[22px] font-medium text-mk-slate">
                <RichTextRuns text={step.description} />
              </p>
            </li>
          ))}
        </ol>
      );
  }
}

/** The typed blocks of an article, in the narrow editorial column. */
export function ArticleBody({ blocks }: { blocks: ArticleBlock[] }) {
  return (
    <div>
      {blocks.map((block, index) => (
        <Block key={index} block={block} />
      ))}
    </div>
  );
}
