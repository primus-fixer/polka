//! Итоги за год: цель по книгам, страницы и часы, по месяцам, жанры, авторы, оценки.

use crate::model::{Format, Status, Title};
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;

/// Цель на год. Пустое поле — без цели.
#[derive(Clone, Debug, Default, PartialEq, Serialize, Deserialize)]
pub struct Goal {
    #[serde(default)]
    pub books: Option<u32>,
}

/// Вид записи в базе для целей; номер — год.
pub const GOAL_KIND: &str = "goal";

#[derive(Clone, Debug, Default, Serialize)]
pub struct Month {
    /// Книги, прочитанные в этом месяце.
    pub books: u32,
}

#[derive(Clone, Debug, Serialize)]
pub struct Count {
    pub name: String,
    pub n: u32,
}

#[derive(Clone, Debug, Default, Serialize)]
pub struct YearStats {
    pub year: i32,
    pub goal: Goal,
    pub books: u32,
    /// Страниц в прочитанных за год книгах (бумажные и электронные).
    pub pages: u32,
    /// Минут аудиокниг, прослушанных за год.
    pub audio_minutes: u32,
    pub dropped: u32,
    pub avg_rating: Option<f32>,
    pub months: Vec<Month>,
    pub genres: Vec<Count>,
    pub authors: Vec<Count>,
    /// Лучшая книга года (по оценке).
    pub best: Option<String>,
    /// Осталось книг до цели — для подсказки «по одной за N дней».
    pub books_left: Option<u32>,
}

fn year_of(t: &Title) -> Option<i32> {
    t.finished.map(|d| d.ymd().0)
}

/// Итоги года по записям.
pub fn year_stats(titles: &[Title], year: i32, goal: Goal) -> YearStats {
    let mut s = YearStats { year, months: vec![Month::default(); 12], ..Default::default() };
    let mut ratings: Vec<u8> = Vec::new();
    let mut genres: BTreeMap<String, u32> = BTreeMap::new();
    let mut authors: BTreeMap<String, u32> = BTreeMap::new();
    let mut best: Option<&Title> = None;

    for t in titles {
        if year_of(t) != Some(year) {
            continue;
        }
        if t.status == Status::Dropped {
            s.dropped += 1;
            continue;
        }
        if t.status != Status::Done {
            continue;
        }
        let month = t.finished.map(|d| d.ymd().1 as usize - 1).unwrap_or(0);
        if let Some(r) = t.rating {
            ratings.push(r);
        }
        s.books += 1;
        s.months[month].books += 1;
        if t.format == Some(Format::Audio) {
            s.audio_minutes += t.minutes.unwrap_or(0);
        } else {
            s.pages += t.pages.unwrap_or(0);
        }
        for g in &t.genres {
            *genres.entry(g.clone()).or_default() += 1;
        }
        for a in &t.creators {
            *authors.entry(a.clone()).or_default() += 1;
        }
        if t.rating.unwrap_or(0) > best.and_then(|b| b.rating).unwrap_or(0) {
            best = Some(t);
        }
    }
    if !ratings.is_empty() {
        let avg = ratings.iter().map(|r| *r as f32).sum::<f32>() / ratings.len() as f32;
        s.avg_rating = Some((avg * 10.0).round() / 10.0);
    }
    s.genres = top(genres, 6);
    s.authors = top(authors, 5).into_iter().filter(|c| c.n > 1).collect();
    s.best = best.map(|t| t.id.clone());
    s.books_left = goal.books.map(|g| g.saturating_sub(s.books));
    s.goal = goal;
    s
}

fn top(map: BTreeMap<String, u32>, n: usize) -> Vec<Count> {
    let mut v: Vec<Count> = map.into_iter().map(|(name, n)| Count { name, n }).collect();
    v.sort_by(|a, b| b.n.cmp(&a.n).then(a.name.cmp(&b.name)));
    v.truncate(n);
    v
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::Date;

    fn d(s: &str) -> Date {
        Date::parse(s).unwrap()
    }

    fn book(id: &str, finished: &str, pages: u32, rating: u8, genre: &str, author: &str) -> Title {
        let mut t = Title::new(id, d("2026-01-01"));
        t.id = id.into();
        t.status = Status::Done;
        t.finished = Some(d(finished));
        t.pages = Some(pages);
        t.rating = Some(rating);
        t.genres = vec![genre.into()];
        t.creators = vec![author.into()];
        t
    }

    #[test]
    fn year_totals() {
        let mut audio = book("sapiens", "2026-11-20", 0, 7, "Научно-популярное", "Юваль Харари");
        audio.format = Some(Format::Audio);
        audio.minutes = Some(900);
        let mut dropped = book("x", "2026-03-01", 300, 3, "Проза", "Кто-то");
        dropped.status = Status::Dropped;
        let mut reading = book("now", "2026-11-25", 200, 8, "Проза", "Кто-то");
        reading.status = Status::Doing;
        reading.finished = None;
        let old = book("old", "2025-12-30", 500, 9, "Проза", "Водолазкин");
        let titles = vec![
            book("piknik", "2026-11-12", 256, 9, "Фантастика", "Аркадий и Борис Стругацкие"),
            book("grad", "2026-06-02", 512, 8, "Фантастика", "Аркадий и Борис Стругацкие"),
            book("lavr", "2026-10-24", 440, 10, "Проза", "Евгений Водолазкин"),
            audio,
            dropped,
            reading,
            old,
        ];
        let s = year_stats(&titles, 2026, Goal { books: Some(24) });
        assert_eq!(s.books, 4);
        assert_eq!(s.pages, 256 + 512 + 440, "у аудиокниги страницы не считаются");
        assert_eq!(s.audio_minutes, 900);
        assert_eq!(s.dropped, 1);
        assert_eq!(s.months[10].books, 2);
        assert_eq!(s.months[9].books, 1);
        assert_eq!(s.genres[0].name, "Фантастика");
        assert_eq!(s.authors.len(), 1, "в авторах только те, у кого больше одной книги");
        assert_eq!(s.best.as_deref(), Some("lavr"));
        assert_eq!(s.books_left, Some(20));
        assert_eq!(s.avg_rating, Some(8.5));
        // Старая цель с «экраном» читается: лишнее поле пропускается.
        let g: Goal = serde_json::from_str(r#"{"books":24,"screen":12}"#).unwrap();
        assert_eq!(g, Goal { books: Some(24) });
    }
}
