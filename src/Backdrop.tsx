/**
 * Фото зала позади раздела: приглушено и растворяется в кирпичной стене (стили в background.css).
 * На узком экране берётся отдельный вертикальный кадр. Родителю нужны relative и isolate.
 */
export function Backdrop({ name, priority = false }: { name: 'bar' | 'wall'; priority?: boolean }) {
  return (
    <picture className={`backdrop backdrop-${name}`} aria-hidden="true">
      <source media="(max-width: 767px)" srcSet={`/bg/${name}-tall.webp`} />
      <img src={`/bg/${name}-wide.webp`} alt="" fetchPriority={priority ? 'high' : 'auto'} loading={priority ? 'eager' : 'lazy'} />
    </picture>
  )
}
