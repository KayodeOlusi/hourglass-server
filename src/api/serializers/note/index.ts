import { NoteWithEvent } from "../../../db/dao/note";

function countWords(content: string) {
  const text = content.trim();
  return text ? text.split(/\s+/).length : 0;
}

const NoteSerializer = {
  toPublic(note: NoteWithEvent) {
    return {
      id: note.id,
      event: { id: note.event.id, title: note.event.title },
      occurrence_date: note.occurrenceDate.toISOString().slice(0, 10),
      title: note.title,
      content: note.content,
      word_count: countWords(note.content),
      source: note.source,
      created_at: note.createdAt,
      updated_at: note.updatedAt,
      deleted_at: note.deletedAt,
    };
  },
};

export { NoteSerializer };
