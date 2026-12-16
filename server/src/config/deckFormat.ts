import { Type as SchemaType, type Schema } from '@google/genai';

// Flashcards are a different object from quiz questions: a card teaches by
// forcing recall, so it carries no answer options to recognise from.
export const DECK_SCHEMA: Schema = {
  type: SchemaType.OBJECT,
  properties: {
    title: {
      type: SchemaType.STRING,
      description: "The title of the flashcard deck.",
    },
    description: {
      type: SchemaType.STRING,
      description: "A brief description of what the deck covers.",
    },
    cards: {
      type: SchemaType.ARRAY,
      description: "The flashcards in the deck.",
      items: {
        type: SchemaType.OBJECT,
        properties: {
          front: {
            type: SchemaType.STRING,
            description:
              "The recall prompt shown first - a term, question, or concept. Never multiple choice.",
          },
          back: {
            type: SchemaType.STRING,
            description:
              "The answer, stated plainly enough for a learner to self-grade against.",
          },
          chapter: {
            type: SchemaType.STRING,
            description:
              "The chapter, lesson, or section this card comes from, used to group the deck.",
          },
        },
        required: ["front", "back", "chapter"],
      },
    },
  },
  required: ["title", "cards"],
};
