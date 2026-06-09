import { RARITY_MULTIPLIERS, ELEMENT_BONUSES, ElementType, RarityType } from '../config';
import { IMagicBook } from '../models/MagicBook';
import { IShelf } from '../models/Library';

export interface KnowledgeCalculationResult {
  totalKnowledge: number;
  knowledgeAccumulationSpeed: number;
  readingEfficiency: number;
  elementScores: Record<ElementType, number>;
  rarityScores: Record<RarityType, number>;
  synergyBonus: number;
  styleBonus: number;
  diversityBonus: number;
}

export interface ShelfOptimizationResult {
  optimalArrangement: {
    bookId: string;
    shelfId: string;
    position: number;
  }[];
  expectedSpeed: number;
  expectedEfficiency: number;
  suggestions: string[];
}

export const calculateBookKnowledgeValue = (
  book: IMagicBook,
  shelf?: IShelf | null
): number => {
  let value = book.knowledgeValue;
  value *= RARITY_MULTIPLIERS[book.rarity];
  value *= ELEMENT_BONUSES[book.element];

  if (shelf) {
    if (shelf.elementFocus === book.element) {
      value *= 1.2;
    }
    value *= shelf.knowledgeAcceleration;
    value *= shelf.styleBonus;
  }

  return Math.floor(value);
};

export const calculateLibraryKnowledge = (
  books: IMagicBook[],
  shelves: IShelf[],
  libraryStyle: string
): KnowledgeCalculationResult => {
  const result: KnowledgeCalculationResult = {
    totalKnowledge: 0,
    knowledgeAccumulationSpeed: 1,
    readingEfficiency: 1,
    elementScores: {} as Record<ElementType, number>,
    rarityScores: {} as Record<RarityType, number>,
    synergyBonus: 1,
    styleBonus: 1,
    diversityBonus: 1,
  };

  const elementTypes = ['fire', 'ice', 'lightning', 'earth', 'wind', 'light', 'dark', 'arcane'] as const;
  const rarityTypes = ['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'] as const;

  elementTypes.forEach(el => {
    result.elementScores[el] = 0;
  });
  rarityTypes.forEach(r => {
    result.rarityScores[r] = 0;
  });

  const shelfMap = new Map<string, IShelf>();
  shelves.forEach(shelf => shelfMap.set(shelf._id.toString(), shelf));

  books.forEach(book => {
    if (!book.isOnShelf || !book.shelfId) return;

    const shelf = shelfMap.get(book.shelfId.toString());
    const bookValue = calculateBookKnowledgeValue(book, shelf || null);

    result.totalKnowledge += bookValue;
    result.elementScores[book.element] += bookValue;
    result.rarityScores[book.rarity] += bookValue;
  });

  const baseSpeed = 1 + (books.filter(b => b.isOnShelf).length / 50) * 0.5;
  result.knowledgeAccumulationSpeed = Math.min(baseSpeed, 5);

  const uniqueElements = elementTypes.filter(el => result.elementScores[el] > 0).length;
  result.diversityBonus = 1 + (uniqueElements - 1) * 0.05;

  result.styleBonus = libraryStyle === 'mystical' ? 1.15 : 1.1;

  const rareBooks = books.filter(b => 
    b.isOnShelf && ['epic', 'legendary', 'mythic'].includes(b.rarity)
  ).length;
  result.synergyBonus = 1 + Math.min(rareBooks * 0.02, 0.5);

  result.knowledgeAccumulationSpeed *= result.diversityBonus;
  result.knowledgeAccumulationSpeed *= result.styleBonus;
  result.knowledgeAccumulationSpeed *= result.synergyBonus;

  const avgBookValue = books.length > 0 ? result.totalKnowledge / books.length : 0;
  result.readingEfficiency = 1 + Math.min(avgBookValue / 1000, 2);
  result.readingEfficiency *= result.diversityBonus;

  if (result.totalKnowledge > 10000) {
    result.knowledgeAccumulationSpeed *= 1.1;
    result.readingEfficiency *= 1.05;
  } else if (result.totalKnowledge > 1000) {
    result.knowledgeAccumulationSpeed *= 1.05;
  }

  return result;
};

export const optimizeShelfArrangement = (
  books: IMagicBook[],
  shelves: IShelf[]
): ShelfOptimizationResult => {
  const suggestions: string[] = [];
  const arrangement: {
    bookId: string;
    shelfId: string;
    position: number;
  }[] = [];

  const availableShelves = [...shelves].sort((a, b) => 
    (b.knowledgeAcceleration * b.styleBonus) - (a.knowledgeAcceleration * a.styleBonus)
  );

  const sortedBooks = [...books].sort((a, b) => {
    const valueA = calculateBookKnowledgeValue(a);
    const valueB = calculateBookKnowledgeValue(b);
    return valueB - valueA;
  });

  const shelfPositions = new Map<string, number>();
  shelves.forEach(s => shelfPositions.set(s._id.toString(), 0));

  sortedBooks.forEach(book => {
    const matchingShelf = availableShelves.find(s => 
      s.elementFocus === book.element && 
      (shelfPositions.get(s._id.toString()) || 0) < s.capacity
    );

    let targetShelf = matchingShelf;

    if (!targetShelf) {
      targetShelf = availableShelves.find(s => 
        (shelfPositions.get(s._id.toString()) || 0) < s.capacity
      );
    }

    if (targetShelf) {
      const position = shelfPositions.get(targetShelf._id.toString()) || 0;
      arrangement.push({
        bookId: book._id.toString(),
        shelfId: targetShelf._id.toString(),
        position,
      });
      shelfPositions.set(targetShelf._id.toString(), position + 1);

      if (matchingShelf && matchingShelf.elementFocus === book.element) {
        suggestions.push(`书籍「${book.title}」与书架「${targetShelf.name}」元素匹配，获得20%加成`);
      }
    }
  });

  if (shelves.length < Math.ceil(books.length / 20)) {
    suggestions.push('建议增加书架数量以提升藏书容量');
  }

  const uniqueFocuses = new Set(shelves.filter(s => s.elementFocus).map(s => s.elementFocus));
  if (uniqueFocuses.size < 5) {
    suggestions.push('建议增加不同元素专注的书架以提升多样性加成');
  }

  const highValueBooks = sortedBooks.filter(b => calculateBookKnowledgeValue(b) > 500);
  if (highValueBooks.length > 0 && shelves.every(s => s.knowledgeAcceleration < 1.5)) {
    suggestions.push('建议升级高价值书籍所在书架的知识加速属性');
  }

  const expectedBooks = arrangement.map(a => {
    const book = books.find(b => b._id.toString() === a.bookId);
    const shelf = shelves.find(s => s._id.toString() === a.shelfId);
    return { book: book!, shelf: shelf! };
  });

  const expectedCalc = calculateLibraryKnowledge(
    expectedBooks.map(eb => ({
      ...eb.book,
      isOnShelf: true,
      shelfId: eb.shelf._id,
    })),
    shelves,
    'classical'
  );

  return {
    optimalArrangement: arrangement,
    expectedSpeed: expectedCalc.knowledgeAccumulationSpeed,
    expectedEfficiency: expectedCalc.readingEfficiency,
    suggestions,
  };
};

export const calculateReadingProgress = (
  book: IMagicBook,
  timeSpentMinutes: number,
  readerEfficiency: number
): { progress: number; knowledgeGained: number } => {
  const effectiveReadingTime = timeSpentMinutes * readerEfficiency;
  const progress = Math.min(100, (effectiveReadingTime / book.readingTime) * 100);
  const knowledgeGained = Math.floor(
    calculateBookKnowledgeValue(book) * (progress / 100)
  );

  return { progress, knowledgeGained };
};

export const calculateExperienceForLevel = (level: number): number => {
  return Math.floor(100 * Math.pow(1.5, level - 1));
};

export const calculateLevelFromExperience = (experience: number): { level: number; currentExp: number; nextLevelExp: number } => {
  let level = 1;
  let cumulative = 0;
  let nextLevelExp = calculateExperienceForLevel(level);

  while (experience >= cumulative + nextLevelExp) {
    cumulative += nextLevelExp;
    level++;
    nextLevelExp = calculateExperienceForLevel(level);
  }

  return {
    level,
    currentExp: experience - cumulative,
    nextLevelExp,
  };
};

export default {
  calculateBookKnowledgeValue,
  calculateLibraryKnowledge,
  optimizeShelfArrangement,
  calculateReadingProgress,
  calculateExperienceForLevel,
  calculateLevelFromExperience,
};
