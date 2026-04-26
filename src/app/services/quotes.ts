import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { ToastController } from '@ionic/angular';
import { CapacitorSQLite, SQLiteConnection, SQLiteDBConnection } from '@capacitor-community/sqlite';
import { Quote } from '../models/quote.model';

const isWeb = Capacitor.getPlatform() === 'web';
const STORAGE_KEY = 'quotes_storage';

@Injectable({
  providedIn: 'root'
})
export class QuotesService {
  private quotesForEmptyDB: Quote[] = [
          { id: 1, text: 'No hay caminos para la paz; la paz es el camino.', author: 'Mahatma Gandhi', createdAt: new Date().getTime() },
          { id: 2, text: 'Lo que no te mata, te hace más fuerte.', author: 'Friedrich Nietzsche', createdAt: new Date().getTime() },
          { id: 3, text: 'Estar preparado es mucho, saber esperar lo es aún más, pero aprovechar el momento adecuado es la clave de la vida.', author: 'Arthur Schnitzler', createdAt: new Date().getTime() },
          { id: 4, text: 'La lógica te llevará desde la A hasta la B. La imaginación te llevará a todas partes.', author: 'Albert Einstein', createdAt: new Date().getTime() },
          { id: 5, text: 'El único modo de hacer un gran trabajo es amar lo que haces.', author: 'Steve Jobs', createdAt: new Date().getTime() },
          { id: 6, text: 'No dejes que el ruido de las opiniones ajenas apague tu propia voz interior.', author: 'Steve Jobs', createdAt: new Date().getTime() },
        ];  
  private quotes: Quote[] = [];
  private db!: SQLiteDBConnection;

  constructor(private toastCtrl: ToastController) {
    if (isWeb) {
      this.loadFromStorage();
    } else {
      this.initSQLite();
    }
  }

  private async showToast(message: string) {
    const toast = await this.toastCtrl.create({
      message,
      duration: 2000,
      position: 'bottom'
    });
    await toast.present();
  }
  // ======================
  // Inicializar SQLite
  // ======================
  private async initSQLite() {
    try {
      const sqliteConnection: SQLiteConnection = new SQLiteConnection(CapacitorSQLite);
      const isConn = await sqliteConnection.isConnection('quotes_db', false);
      this.db = isConn.result
        ? await sqliteConnection.retrieveConnection('quotes_db', false)
        : await sqliteConnection.createConnection('quotes_db', false, 'no-encryption', 1, false);
      await this.db.open();

      // Crear tabla si no existe
      await this.db.execute(`
        CREATE TABLE IF NOT EXISTS quotes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          text TEXT NOT NULL,
          author TEXT NOT NULL,
          createdAt INTEGER NOT NULL
        );
      `);

      // Si está vacía, insertar iniciales
      const result = await this.db.query('SELECT COUNT(*) as count FROM quotes');
      if (result.values && result.values[0].count === 0) {
        const initialQuotes: Quote[] = this.quotesForEmptyDB;

        for (let q of initialQuotes) {
          await this.db.run('INSERT INTO quotes (text, author, createdAt) VALUES (?, ?, ?)', [q.text, q.author, q.createdAt]);
        }
        this.showToast('Datos iniciales insertados 🚀');
      } else {
        this.showToast('BD ya contenía datos 📚');
      }

      await this.loadFromSQLite();
    } catch (err) {
      this.showToast('Error inicializando BD: ' + err);
      console.error('Error inicializando SQLite:', err);
    }
  }

  // ======================
  // WEB: localStorage
  // ======================
  private loadFromStorage() {
    const data = localStorage.getItem(STORAGE_KEY);
    if (data) {
      this.quotes = JSON.parse(data);
    } else {
      // Cargar iniciales en web
      this.quotes = this.quotesForEmptyDB;
      this.saveToStorage();
    }
  }

  private saveToStorage() {
    if (isWeb) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.quotes));
    }
  }

  // ======================
  // Carga desde SQLite
  // ======================
  private async loadFromSQLite() {
    try {
      const res = await this.db.query('SELECT * FROM quotes');
      this.showToast(`Cargadas ${res.values?.length || 0} citas ✨`);
      this.quotes = res.values as Quote[];
    } catch (err) {
      this.showToast('Error leyendo citas: ' + err);
      this.quotes = [];
    }
  }

  // ======================
  // Métodos públicos
  // ======================
  async getAllQuotes(): Promise<Quote[]> {
    if (isWeb) {
      return [...this.quotes];
    } else {
      await this.loadFromSQLite();
      return [...this.quotes];
    }
  }

  async getQuoteCount(): Promise<number> {
    if (isWeb) {
      return this.quotes.length;
    } else {
      const result = await this.db.query('SELECT COUNT(*) as count FROM quotes');
      return result.values?.[0]?.count || 0;
    }
  }

  async searchQuotes(query: string): Promise<Quote[]> {
    const lowerQuery = query.toLowerCase();
    return this.quotes.filter(q => 
      q.text.toLowerCase().includes(lowerQuery) || 
      q.author.toLowerCase().includes(lowerQuery)
    );
  }

  async updateQuote(id: number, updatedQuote: Partial<Quote>): Promise<boolean> {
    if (isWeb) {
      const index = this.quotes.findIndex(q => q.id === id);
      if (index !== -1) {
        this.quotes[index] = { ...this.quotes[index], ...updatedQuote };
        this.saveToStorage();
        return true;
      }
      return false;
    } else {
      const fields: string[] = [];
      const values: any[] = [];
      
      if (updatedQuote.text) {
        fields.push('text = ?');
        values.push(updatedQuote.text);
      }
      if (updatedQuote.author) {
        fields.push('author = ?');
        values.push(updatedQuote.author);
      }
      
      if (fields.length > 0) {
        values.push(id);
        await this.db.run(`UPDATE quotes SET ${fields.join(', ')} WHERE id = ?`, values);
        await this.loadFromSQLite();
        return true;
      }
      return false;
    }
  }

  async getRandomQuote(): Promise<Quote> {
    if (this.quotes.length === 0) {
      if (!isWeb) await this.loadFromSQLite();
    }
    const index = Math.floor(Math.random() * this.quotes.length);
    return this.quotes[index];
  }

  async addQuote(quote: Quote) {
    quote.createdAt = new Date().getTime();

    if (isWeb) {
      quote.id = this.quotes.length ? Math.max(...this.quotes.map(q => q.id)) + 1 : 1;
      this.quotes.push(quote);
      this.saveToStorage();
    } else {
      await this.db.run('INSERT INTO quotes (text, author, createdAt) VALUES (?, ?, ?)', [quote.text, quote.author, quote.createdAt]);
      await this.loadFromSQLite();
    }
  }

  async deleteQuote(id: number) {
    if (isWeb) {
      this.quotes = this.quotes.filter(q => q.id !== id);
      this.saveToStorage();
    } else {
      await this.db.run('DELETE FROM quotes WHERE id = ?', [id]);
      await this.loadFromSQLite();
    }
  }
}
