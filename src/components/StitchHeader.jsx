import React from 'react';

export function StitchHeader({
  title = 'VoicePath',
  titleIcon = 'graphic_eq',
  isDestinationTitle = false,
  badgeText,
  badgeIcon,
  badgeVariant = 'status',
  onClose = null,
  closeLabel = 'Close',
}) {
  const badgeClass =
    badgeVariant === 'warning'
      ? 'vp-badge vp-badge-warning'
      : badgeVariant === 'error'
        ? 'vp-badge vp-badge-error'
        : 'vp-badge vp-badge-status';

  return (
    <header className="vp-header">
      <div className="vp-brand">
        <span
          className="material-symbols-outlined vp-brand-icon"
          style={{ fontSize: isDestinationTitle ? '24px' : '28px' }}
          aria-hidden="true"
        >
          {titleIcon}
        </span>
        {isDestinationTitle ? (
          <span className="vp-header-dest">{title}</span>
        ) : (
          <span className="vp-wordmark">{title}</span>
        )}
      </div>

      {onClose ? (
        <button
          type="button"
          className="vp-icon-btn"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <span className="material-symbols-outlined" style={{ fontSize: '24px' }} aria-hidden="true">
            close
          </span>
        </button>
      ) : (
        badgeText && (
          <span className={badgeClass} role="status">
            {badgeIcon && (
              <span className="material-symbols-outlined vp-badge-icon" aria-hidden="true">
                {badgeIcon}
              </span>
            )}
            <span>{badgeText}</span>
          </span>
        )
      )}
    </header>
  );
}
