import { useState, useMemo } from 'react';
import { cocktails } from '../data';
import type { Cocktail } from '../types';

interface Props {
  favorites: string[];
  toggleFavorite: (id: string) => void;
  openDetail: (id: string) => void;
}

interface MatchResult {
  cocktail: Cocktail;
  matched: string[];
  missing: string[];
  matchRate: number;
}

const PANTRY_KEY = 'cocktail-pantry';

function loadPantry(): string[] {
  try {
    const raw = localStorage.getItem(PANTRY_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function savePantry(items: string[]) {
  localStorage.setItem(PANTRY_KEY, JSON.stringify(items));
}

function normalizeIngredient(name: string): string {
  return name
    .replace(/^新鲜/, '')
    .replace(/角$/, '')
    .replace(/片$/, '')
    .replace(/汁$/, '')
    .replace(/梗$/, '')
    .replace(/皮$/, '')
    .replace(/枝$/, '')
    .replace(/叶$/, '')
    .replace(/装饰用$/, '')
    .replace(/^\d+-?\d*片/, '')
    .replace(/^半?个/, '')
    .replace(/^1根/, '')
    .replace(/^1颗/, '')
    .replace(/^3颗/, '')
    .trim();
}

function getAllIngredients(): string[] {
  const set = new Set<string>();
  cocktails.forEach(c => {
    c.ingredients.forEach(ing => {
      const norm = normalizeIngredient(ing.name);
      if (norm && norm !== '冰' && norm !== '碎冰' && norm !== '冰块' && norm !== '水') {
        set.add(norm);
      }
    });
  });
  return Array.from(set).sort();
}

function ingredientMatches(pantryItem: string, ingredientName: string): boolean {
  const p = normalizeIngredient(pantryItem);
  const i = normalizeIngredient(ingredientName);
  if (p === i) return true;
  if (p.includes(i) || i.includes(p)) return true;
  if (p.includes('朗姆') && i.includes('朗姆')) return true;
  if (p.includes('威士忌') && i.includes('威士忌')) return true;
  if (p.includes('薄') && i.includes('薄')) return true;
  if (p.includes('柠檬') && i.includes('柠檬')) return true;
  if (p.includes('咖啡') && i.includes('咖啡')) return true;
  if (p.includes('樱桃') && i.includes('樱桃')) return true;
  if (p.includes('橙') && i.includes('橙')) return true;
  return false;
}

export function PantryPage({ favorites, toggleFavorite, openDetail }: Props) {
  const allIngredients = useMemo(() => getAllIngredients(), []);
  const [selected, setSelected] = useState<string[]>(loadPantry);
  const [showAll, setShowAll] = useState(false);

  const handleToggle = (item: string) => {
    setSelected(prev => {
      const next = prev.includes(item)
        ? prev.filter(i => i !== item)
        : [...prev, item];
      savePantry(next);
      return next;
    });
  };

  const handleClear = () => {
    setSelected([]);
    savePantry([]);
  };

  const results: MatchResult[] = useMemo(() => {
    if (selected.length === 0) return [];
    return cocktails
      .map(c => {
        const matched: string[] = [];
        const missing: string[] = [];
        c.ingredients.forEach(ing => {
          const norm = normalizeIngredient(ing.name);
          if (norm === '冰' || norm === '碎冰' || norm === '冰块' || norm === '水') {
            return;
          }
          const hasMatch = selected.some(s => ingredientMatches(s, ing.name));
          if (hasMatch) {
            matched.push(ing.name);
          } else {
            missing.push(ing.name);
          }
        });
        const total = matched.length + missing.length;
        const matchRate = total === 0 ? 0 : matched.length / total;
        return { cocktail: c, matched, missing, matchRate };
      })
      .filter(r => r.matched.length > 0)
      .sort((a, b) => {
        if (a.missing.length !== b.missing.length) return a.missing.length - b.missing.length;
        if (b.matchRate !== a.matchRate) return b.matchRate - a.matchRate;
        return b.matched.length - a.matched.length;
      });
  }, [selected]);

  const { readyCocktails, partialCocktails } = useMemo(() => {
    const ready: MatchResult[] = [];
    const partial: MatchResult[] = [];
    results.forEach(r => {
      if (r.missing.length === 0) {
        ready.push(r);
      } else {
        partial.push(r);
      }
    });
    return { readyCocktails: ready, partialCocktails: partial };
  }, [results]);

  const displayedIngredients = showAll ? allIngredients : allIngredients.slice(0, 24);

  const renderCard = (r: MatchResult) => (
    <div
      key={r.cocktail.id}
      className="cocktail-card pantry-card"
      onClick={() => openDetail(r.cocktail.id)}
    >
      <div className="card-color-strip" style={{ background: r.cocktail.color }} />
      <div className="card-body">
        <div className="card-header">
          <div>
            <div className="card-name">{r.cocktail.name}</div>
            <div className="card-name-en">{r.cocktail.nameEn}</div>
          </div>
          <button
            className="fav-btn"
            onClick={e => {
              e.stopPropagation();
              toggleFavorite(r.cocktail.id);
            }}
            title={favorites.includes(r.cocktail.id) ? '取消收藏' : '收藏'}
          >
            {favorites.includes(r.cocktail.id) ? '❤️' : '🤍'}
          </button>
        </div>
        <div className="card-meta">
          <span className="tag tag-spirit">{r.cocktail.baseSpirit}</span>
          <span className="tag tag-alc">酒精 {r.cocktail.abv}%</span>
          <span
            className={`match-rate-tag ${
              r.matchRate >= 0.8 ? 'rate-high' : r.matchRate >= 0.5 ? 'rate-mid' : 'rate-low'
            }`}
          >
            {r.missing.length === 0 ? '✅ 可直接调制' : `匹配 ${Math.round(r.matchRate * 100)}%`}
          </span>
        </div>
        <div className="match-detail">
          <div className="match-line">
            <span className="match-label matched-label">✓ 已有：</span>
            <span className="match-text">{r.matched.join('、')}</span>
          </div>
          {r.missing.length > 0 && (
            <div className="match-line">
              <span className="match-label missing-label">✗ 缺少：</span>
              <span className="match-text">{r.missing.join('、')}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <main className="main-content pantry-page">
      <div className="pantry-intro">
        <h2 className="pantry-title">🧂 勾选手头材料</h2>
        <p className="pantry-subtitle">勾选你家里现有的材料，看看能调出哪些鸡尾酒</p>
      </div>

      <div className="pantry-controls">
        <div className="pantry-count">
          已选 <span className="results-count">{selected.length}</span> 种材料
        </div>
        {selected.length > 0 && (
          <button className="pantry-clear-btn" onClick={handleClear}>
            清空选择
          </button>
        )}
      </div>

      <div className="ingredient-grid">
        {displayedIngredients.map(ing => (
          <label
            key={ing}
            className={`ingredient-chip ${selected.includes(ing) ? 'selected' : ''}`}
          >
            <input
              type="checkbox"
              checked={selected.includes(ing)}
              onChange={() => handleToggle(ing)}
              style={{ display: 'none' }}
            />
            {ing}
          </label>
        ))}
      </div>

      {!showAll && allIngredients.length > 24 && (
        <div className="pantry-show-more">
          <button className="show-more-btn" onClick={() => setShowAll(true)}>
            展开全部材料 ({allIngredients.length}) ▾
          </button>
        </div>
      )}

      {selected.length === 0 ? (
        <div className="empty-state">
          <span className="icon">👆</span>
          <h3>勾选你手头的材料</h3>
          <p>从上方材料列表中勾选出你已有的材料，即可查看可调酒款</p>
        </div>
      ) : results.length === 0 ? (
        <div className="empty-state">
          <span className="icon">🤔</span>
          <h3>暂无匹配的鸡尾酒</h3>
          <p>试试勾选更多常见材料，比如苏打水、青柠、糖浆等</p>
        </div>
      ) : (
        <>
          {readyCocktails.length > 0 && (
            <>
              <div className="results-info results-section-header">
                ✅ 材料齐全，可直接调制 <span className="results-count">{readyCocktails.length}</span> 款
              </div>
              <div className="card-grid">{readyCocktails.map(renderCard)}</div>
            </>
          )}

          {partialCocktails.length > 0 && (
            <>
              <div className="results-info results-section-header" style={{ marginTop: readyCocktails.length > 0 ? 32 : 0 }}>
                ⏳ 还差部分材料（{partialCocktails.length} 款）
              </div>
              <div className="card-grid">{partialCocktails.map(renderCard)}</div>
            </>
          )}
        </>
      )}
    </main>
  );
}
