import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { PODIUM_SIZE, type Book, type PodiumEntry } from '@bookquest/shared';
import { BookCover } from '@/components/BookCover';
import { Avatar } from '@/features/profile/components/Avatar';
import { useT } from '@/i18n';
import { Motes } from './Motes';

interface WinnersStageProps {
  book: Book | null;
  /** The prize places, in the API's rank order. */
  winners: PodiumEntry[];
}

/** Home once results are out: the book steps up and the winners take its place in the light. */
export function WinnersStage({ book, winners }: WinnersStageProps) {
  const t = useT().home;

  return (
    <>
      {book && (
        // The way to the book's page, which has no tab.
        <Link to="/book" className="winners-book">
          <div className="cover-box">
            <BookCover title={book.title} author={book.author} coverUrl={book.coverUrl} />
          </div>
          <div className="min-w-0">
            <h1 className="booktitle">{book.title}</h1>
            <p className="byline">{book.author}</p>
          </div>
        </Link>
      )}

      <section className="winners" aria-label={t.winners}>
        <Motes />
        <WinnersRow winners={winners.slice(0, 3)} />
        <WinnersRow winners={winners.slice(3)} />
      </section>
    </>
  );
}

function WinnersRow({ winners }: { winners: PodiumEntry[] }) {
  if (winners.length === 0) return null;
  return (
    <ol className="winners__row">
      {winners.map((winner) => (
        <Winner key={winner.number} winner={winner} />
      ))}
    </ol>
  );
}

function Winner({ winner }: { winner: PodiumEntry }) {
  const t = useT().home;
  // Last place first, so the winner arrives last.
  const style = { '--turn': PODIUM_SIZE - winner.rank } as CSSProperties;

  return (
    <li className="winner" data-rank={winner.rank} style={style}>
      <span className="winner__beam" aria-hidden="true" />
      <div className="winner__mascot" aria-hidden="true">
        <span className="winner__shadow" />
        <div className="winner__jump">
          <Avatar name={winner.fullName} avatar={winner.avatar} className="w-full" />
        </div>
      </div>
      <div className="winner__block">
        <div className="winner__top" aria-hidden="true" />
        <div className="winner__front">
          <span className="winner__rank" aria-hidden="true">
            {winner.rank}
          </span>
          <span className="sr-only">{t.place(winner.rank)}</span>
          <p className="winner__name">{winner.fullName}</p>
        </div>
      </div>
    </li>
  );
}
