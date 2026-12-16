import { useId, useState } from 'react';
import { Link } from 'react-router';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowRight01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import type { NewsDetails } from '../../data/types';
import { NewsArticleContent, prepareArticle } from '../../pages/NewsArticleContent';
import { NewsDate } from '../../pages/NewsCard';
import '../../pages/news.css';
import { ModalDialog } from '../ModalDialog';
import { measureCard } from '../measureCard';
import { SmoothImage } from '../SmoothImage';
import { UPDATE_COVERS } from './covers';
import { pickCover } from './latestUpdate';
import './update-popover.css';

export interface UpdatePopoverProps {
  post: NewsDetails;
  onClose: () => void;
}

export function UpdatePopover({ post, onClose }: UpdatePopoverProps) {
  const titleId = useId();
  const [coverFailed, setCoverFailed] = useState(false);
  const coverUrl = pickCover(post.id, UPDATE_COVERS);
  const { content } = prepareArticle(post);
  const showCover = !!coverUrl && !coverFailed;
  const articleHref = '/news/' + encodeURIComponent(post.id);

  return (
    <ModalDialog
      size="feature"
      labelledBy={titleId}
      className="update-popover card-surface"
      surfaceRef={measureCard}
      onClose={onClose}
    >
      <div className="update-popover-layout">
        <div className="update-popover-copy">
          <div className="update-popover-scroll">
            <header className="update-popover-header">
              <div className="update-popover-meta">
                <span className="update-popover-badge">Обновление</span>
                <NewsDate value={post.publishedAt} />
              </div>
              <h2 id={titleId} className="update-popover-title">{post.title}</h2>
              {post.description && <p className="update-popover-description">{post.description}</p>}
            </header>
            {content && (
              <div className="update-popover-body">
                <NewsArticleContent post={post} content={content} omitMedia />
              </div>
            )}
          </div>
          <div className="update-popover-actions">
            <button
              type="button"
              className="button button-light update-popover-mobile-close"
              onClick={onClose}
            >
              Закрыть
            </button>
            <Link
              to={articleHref}
              className="button update-popover-read"
              onClick={onClose}
            >
              <span>Читать в Летописи</span>
              <HugeiconsIcon icon={ArrowRight01Icon} size={17} aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="update-popover-media">
          <button
            type="button"
            className="button button-glass icon-button update-popover-close"
            aria-label="Закрыть"
            onClick={onClose}
          >
            <HugeiconsIcon icon={Cancel01Icon} size={18} aria-hidden="true" />
          </button>
          {showCover ? (
            <SmoothImage
              className="update-popover-cover"
              src={coverUrl}
              alt=""
              priority
              onError={() => setCoverFailed(true)}
            />
          ) : (
            <div className="update-popover-placeholder" aria-hidden="true">
              <img src="/assets/paimon-logo.svg" alt="" />
            </div>
          )}
        </div>
      </div>
    </ModalDialog>
  );
}

export default UpdatePopover;
