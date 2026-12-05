//! Запись на полке — книга.
//!
//! Одна запись — одно произведение. Статус — «Хочу», «Читаю», «Прочитано» или «Брошено».
//! До 0.13.0 на полке были и фильмы с сериалами; такие записи (если они где-то остались)
//! читаются как книги — лишние поля пропускаются.

use crate::date::Date;
use crate::error::{bad, Result};
use serde::{Deserialize, Serialize};

/// Вид записи в базе.
pub const KIND: &str = "title";

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Status {
    /// Хочу прочитать.
    Want,
    /// В процессе.
    Doing,
    /// Готово.
    Done,
    /// Брошено.
    Dropped,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum Format {
    Paper,
    Ebook,
    Audio,
}

/// Откуда запись: каталог и номер в нём — чтобы найти другие обложки.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct SourceRef {
    pub provider: String,
    pub id: String,
}

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
pub struct Title {
    pub id: String,
    pub title: String,
    /// Оригинальное название (у переводов).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub original: Option<String>,
    /// Авторы.
    #[serde(default)]
    pub creators: Vec<String>,
    /// «1972».
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub year: Option<String>,
    /// Номер снимка обложки в базе (SHA-256).
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cover: Option<String>,
    /// Откуда обложка: «FantLab · АСТ, 2021», «своё фото».
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cover_source: Option<String>,
    pub status: Status,
    pub added: Date,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub started: Option<Date>,
    /// День, когда закончил — или бросил.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub finished: Option<Date>,
    /// Оценка от 1 до 10.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub rating: Option<u8>,
    #[serde(default, skip_serializing_if = "String::is_empty")]
    pub note: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub genres: Vec<String>,

    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub format: Option<Format>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub isbn: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub publisher: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pages: Option<u32>,

    /// Длительность аудиокниги, минут.
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub minutes: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub about: Option<String>,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub sources: Vec<SourceRef>,
}

impl Title {
    /// Пустая запись «Хочу» с сегодняшней датой добавления.
    pub fn new(title: &str, today: Date) -> Title {
        Title {
            id: String::new(),
            title: title.trim().to_string(),
            original: None,
            creators: Vec::new(),
            year: None,
            cover: None,
            cover_source: None,
            status: Status::Want,
            added: today,
            started: None,
            finished: None,
            rating: None,
            note: String::new(),
            tags: Vec::new(),
            genres: Vec::new(),
            format: None,
            isbn: None,
            publisher: None,
            pages: None,
            minutes: None,
            about: None,
            sources: Vec::new(),
        }
    }

    /// Проверка перед записью: название, оценка, метки, жанры, даты.
    pub fn check(&self) -> Result<()> {
        if self.title.trim().is_empty() {
            return Err(bad("Нужно название"));
        }
        if self.title.chars().count() > 300 {
            return Err(bad("Название длиннее 300 знаков"));
        }
        if let Some(r) = self.rating {
            if !(1..=10).contains(&r) {
                return Err(bad("Оценка — от 1 до 10"));
            }
        }
        if self.note.chars().count() > 20_000 {
            return Err(bad("Заметка длиннее 20 000 знаков"));
        }
        if self.tags.len() > 30 || self.tags.iter().any(|t| t.trim().is_empty() || t.chars().count() > 40) {
            return Err(bad("Метки: не больше 30, каждая до 40 знаков"));
        }
        if self.genres.len() > 10 || self.genres.iter().any(|g| g.trim().is_empty() || g.chars().count() > 60) {
            return Err(bad("Жанры: не больше 10, каждый до 60 знаков"));
        }
        if let (Some(a), Some(b)) = (self.started, self.finished) {
            if b < a {
                return Err(bad("Дата окончания раньше даты начала"));
            }
        }
        Ok(())
    }

    /// Метки без повторов и пробелов по краям.
    pub fn tidy(&mut self) {
        self.title = self.title.trim().to_string();
        let mut tags: Vec<String> = Vec::new();
        for t in self.tags.iter().map(|t| t.trim().to_string()).filter(|t| !t.is_empty()) {
            if !tags.iter().any(|x| x.to_lowercase() == t.to_lowercase()) {
                tags.push(t);
            }
        }
        self.tags = tags;
        let mut genres: Vec<String> = Vec::new();
        for g in self.genres.iter().map(|g| g.split_whitespace().collect::<Vec<_>>().join(" ")).filter(|g| !g.is_empty()) {
            if !genres.iter().any(|x| x.to_lowercase() == g.to_lowercase()) {
                genres.push(g);
            }
        }
        self.genres = genres;
        self.creators.retain(|c| !c.trim().is_empty());
    }

    /// Сменить статус и проставить даты: начал — сегодня, закончил или бросил — сегодня.
    pub fn set_status(&mut self, status: Status, today: Date) {
        match status {
            Status::Want => {
                self.started = None;
                self.finished = None;
            }
            Status::Doing => {
                if self.started.is_none() {
                    self.started = Some(today);
                }
                self.finished = None;
            }
            Status::Done | Status::Dropped => {
                if self.finished.is_none() || self.status != status {
                    self.finished = Some(today);
                }
                if let Some(s) = self.started {
                    if s > today {
                        self.started = Some(today);
                    }
                }
            }
        }
        self.status = status;
    }

    /// День, по которому запись стоит в ленте: закончил, начал или добавил.
    pub fn feed_date(&self) -> Date {
        self.finished.or(self.started).unwrap_or(self.added)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn d(s: &str) -> Date {
        Date::parse(s).unwrap()
    }

    #[test]
    fn genres_are_tidied_and_checked() {
        let mut t = Title::new("Цивилизация каннибалов", d("2026-11-15"));
        t.genres = vec![" Психология ".into(), "психология".into(), "Научно-популярное".into(), "  ".into()];
        t.tidy();
        assert_eq!(t.genres, ["Психология", "Научно-популярное"]);
        assert!(t.check().is_ok());
        t.genres = (0..11).map(|i| format!("жанр {i}")).collect();
        assert!(t.check().is_err(), "больше 10 жанров");
    }

    #[test]
    fn status_dates() {
        let mut t = Title::new("Пикник на обочине", d("2026-11-01"));
        t.set_status(Status::Doing, d("2026-11-02"));
        assert_eq!(t.started, Some(d("2026-11-02")));
        t.set_status(Status::Done, d("2026-11-12"));
        assert_eq!(t.finished, Some(d("2026-11-12")));
        assert_eq!(t.feed_date(), d("2026-11-12"));
        t.set_status(Status::Want, d("2026-11-13"));
        assert_eq!((t.started, t.finished), (None, None));
    }

    #[test]
    fn checks() {
        let mut t = Title::new("  ", d("2026-11-01"));
        assert!(t.check().is_err());
        t.title = "Лавр".into();
        t.rating = Some(11);
        assert!(t.check().is_err());
        t.rating = Some(10);
        t.tags = vec!["с семьёй".into(), " С семьёй ".into(), "".into()];
        t.tidy();
        assert_eq!(t.tags, vec!["с семьёй".to_string()]);
        assert!(t.check().is_ok());
    }

    #[test]
    fn json_round_trip_and_old_records() {
        let mut t = Title::new("Лавр", d("2026-10-10"));
        t.id = "lavr".into();
        t.pages = Some(440);
        let s = serde_json::to_string(&t).unwrap();
        assert!(!s.contains("\"isbn\""), "пустые поля не пишутся");
        assert!(!s.contains("\"kind\""));
        let back: Title = serde_json::from_str(&s).unwrap();
        assert_eq!(back, t);
        // Запись до 0.13.0 — с видом и сезонами — читается: лишнее пропускается.
        let old = r#"{"id":"bb","kind":"series","title":"Во все тяжкие","status":"doing","added":"2026-10-15","kp":8.9,"seasons":[{"no":1,"episodes":7,"seen":[]}]}"#;
        let t: Title = serde_json::from_str(old).unwrap();
        assert_eq!((t.id.as_str(), t.title.as_str(), t.status), ("bb", "Во все тяжкие", Status::Doing));
    }
}
