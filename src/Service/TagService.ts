import { Tag } from '@/Entity/Tag'
import { TagLink, type TaggableEntityType } from '@/Entity/TagLink'
import type { EntityManager } from '@/Repository/EntityManager'
import { isoInstant } from './Clock'

export type TagResult = { ok: true; tag: Tag } | { ok: false; error: string }
export type TagLinkResult = { ok: true; link: TagLink } | { ok: false; error: string }

/** Each whitespace-separated word: first character upper, the rest lower. */
export function formatTagNameTitleCase(name: string): string {
  const trimmed = name.trim()
  if (trimmed === '') return ''
  return trimmed
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

export class TagService {
  constructor(private readonly em: EntityManager) {}

  createTag(name: string): TagResult {
    const formatted = formatTagNameTitleCase(name)
    if (formatted === '') return { ok: false, error: 'purchase.validation.required' }
    const existing = this.em.tags.findActiveByName(formatted)
    if (existing !== null) return { ok: false, error: 'tag.duplicate' }
    const tag = new Tag()
    tag.id = this.em.tags.nextId()
    tag.name = formatted
    tag.createdAt = isoInstant(this.em.clock)
    this.em.tags.save(tag)
    return { ok: true, tag }
  }

  updateTag(id: string, name: string): TagResult {
    const tag = this.em.tags.find(id)
    const formatted = formatTagNameTitleCase(name)
    if (tag === null) return { ok: false, error: 'errors.actionFailed' }
    if (formatted === '') return { ok: false, error: 'purchase.validation.required' }
    const duplicate = this.em.tags.findActiveByName(formatted)
    if (duplicate !== null && duplicate.id !== id) return { ok: false, error: 'tag.duplicate' }
    tag.name = formatted
    this.em.tags.save(tag)
    return { ok: true, tag }
  }

  deleteTag(id: string): TagResult {
    const tag = this.em.tags.find(id)
    if (tag === null) return { ok: false, error: 'errors.actionFailed' }
    if (this.em.tagLinks.findActive().some((link) => link.tagId === id)) {
      return { ok: false, error: 'tag.hasActiveLinks' }
    }
    tag.deleted = 'true'
    this.em.tags.save(tag)
    return { ok: true, tag }
  }

  archiveTag(id: string): TagResult {
    const tag = this.em.tags.find(id)
    if (tag === null) return { ok: false, error: 'errors.actionFailed' }
    if (this.em.tagLinks.findActive().some((link) => link.tagId === id)) {
      return { ok: false, error: 'tag.hasActiveLinks' }
    }
    tag.archived = 'true'
    this.em.tags.save(tag)
    return { ok: true, tag }
  }

  restoreTag(id: string): TagResult {
    const tag = this.em.tags.find(id)
    if (tag === null) return { ok: false, error: 'errors.actionFailed' }
    const duplicate = this.em.tags.findActiveByName(tag.name)
    if (duplicate !== null && duplicate.id !== id) return { ok: false, error: 'tag.duplicate' }
    tag.archived = ''
    tag.deleted = ''
    this.em.tags.save(tag)
    return { ok: true, tag }
  }

  /**
   * Link a tag to a client or job, reusing an existing tag case-insensitively
   * or creating a Title Cased one. No-op when the link already exists.
   */
  addTagToEntity(entityType: TaggableEntityType, entityId: string, name: string): TagResult {
    if (name.trim() === '') return { ok: false, error: 'purchase.validation.required' }

    let tag = this.em.tags.findActiveByName(name)
    if (tag === null) {
      tag = new Tag()
      tag.id = this.em.tags.nextId()
      tag.name = formatTagNameTitleCase(name)
      tag.createdAt = isoInstant(this.em.clock)
      this.em.tags.save(tag)
    }

    if (!this.em.tagLinks.hasActiveLink(tag.id, entityType, entityId)) {
      const link = new TagLink()
      link.id = this.em.tagLinks.nextId()
      link.tagId = tag.id
      link.entityType = entityType
      link.entityId = entityId
      link.createdAt = isoInstant(this.em.clock)
      this.em.tagLinks.save(link)
    }
    return { ok: true, tag }
  }

  linkExistingTag(entityType: TaggableEntityType, entityId: string, tagId: string): TagLinkResult {
    const tag = this.em.tags.find(tagId)
    if (tag === null || !tag.isActive()) return { ok: false, error: 'errors.actionFailed' }
    if (entityId.trim() === '') return { ok: false, error: 'errors.actionFailed' }
    const existing = this.em.tagLinks.findActiveByEntity(entityType, entityId)
      .find((link) => link.tagId === tagId)
    if (existing !== undefined) return { ok: true, link: existing }
    const link = new TagLink()
    link.id = this.em.tagLinks.nextId()
    link.tagId = tagId
    link.entityType = entityType
    link.entityId = entityId
    link.createdAt = isoInstant(this.em.clock)
    this.em.tagLinks.save(link)
    return { ok: true, link }
  }

  removeTagLink(linkId: string): TagLinkResult {
    const link = this.em.tagLinks.find(linkId)
    if (link === null) return { ok: false, error: 'errors.actionFailed' }
    this.em.tagLinks.remove(linkId)
    return { ok: true, link }
  }

  /** Tag links are the one hard-deleted sheet: the row is physically removed. */
  removeTagFromEntity(entityType: TaggableEntityType, entityId: string, tagId: string): void {
    for (const link of this.em.tagLinks.findActiveByEntity(entityType, entityId)) {
      if (link.tagId === tagId) this.em.tagLinks.remove(link.id)
    }
  }

  listTagsForEntity(entityType: TaggableEntityType, entityId: string): Tag[] {
    const tags: Tag[] = []
    for (const link of this.em.tagLinks.findActiveByEntity(entityType, entityId)) {
      const tag = this.em.tags.find(link.tagId)
      if (tag !== null && tag.isActive()) tags.push(tag)
    }
    return tags
  }
}
