import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { QuotesService } from 'src/app/services/quotes';
import { IonContent, IonToolbar, IonHeader, IonButton, IonTitle, IonButtons, IonCardContent, IonCard, IonList, IonItem, IonLabel, IonText } from "@ionic/angular/standalone";
import { RouterLink } from '@angular/router';
import { Quote } from 'src/app/models/quote.model';
import { Preferences } from '@capacitor/preferences';

@Component({
  selector: 'app-quotes',
  templateUrl: './quotes.page.html',
  styleUrls: ['./quotes.page.scss'],
  imports: [IonText, IonItem, IonList, IonCard, IonCardContent, IonButtons, IonToolbar, IonContent, IonHeader, IonButton, IonTitle, FormsModule, CommonModule, RouterLink],
})
export class QuotesPage implements OnInit {
  allowDeleteOnRandom: boolean = false;
  randomQuote!: Quote;
  allQuotes: Quote[] = [];
  showAllQuotes: boolean = false;
  searchQuery: string = '';
  filteredQuotes: Quote[] = [];
  quoteCount: number = 0;

  constructor(private quotesService: QuotesService) {}

  async ngOnInit() {
    const { value } = await Preferences.get({ key: 'allowDeleteOnRandom' });
    this.allowDeleteOnRandom = value === 'true';
    this.quoteCount = await this.quotesService.getQuoteCount();
    this.loadRandomQuote();
  }

  async loadRandomQuote() {
    await this.quotesService.getRandomQuote().then((quote) => {
      this.randomQuote = quote as Quote;
    });
  }

  async loadAllQuotes() {
    this.allQuotes = await this.quotesService.getAllQuotes();
    this.filteredQuotes = this.allQuotes;
  }

  async deleteQuote() {
    if (this.randomQuote) {
      await this.quotesService.deleteQuote(this.randomQuote.id);
      this.quoteCount = await this.quotesService.getQuoteCount();
      await this.loadRandomQuote();
    }
  }

  getRandomQuote() {
    this.loadRandomQuote();
  }

  async toggleShowQuotes() {
    this.showAllQuotes = !this.showAllQuotes;
    if (this.showAllQuotes) {
      await this.loadAllQuotes();
    }
  }

  async searchQuotes() {
    if (this.searchQuery.trim()) {
      this.filteredQuotes = await this.quotesService.searchQuotes(this.searchQuery);
    } else {
      this.filteredQuotes = this.allQuotes;
    }
  }

  async deleteQuoteById(id: number) {
    await this.quotesService.deleteQuote(id);
    this.quoteCount = await this.quotesService.getQuoteCount();
    await this.loadAllQuotes();
  }
}
