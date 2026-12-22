import { HttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { appConfig } from './app.config';

describe('appConfig', () => {
  it('provides the router and the HTTP client', () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    expect(TestBed.inject(Router).config.length).toBeGreaterThan(0);
    expect(TestBed.inject(HttpClient)).toBeTruthy();
  });
});
