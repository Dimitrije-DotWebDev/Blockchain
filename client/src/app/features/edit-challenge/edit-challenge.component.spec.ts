import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EditChallengeComponent } from './edit-challenge.component';

describe('EditChallengeComponent', () => {
  let component: EditChallengeComponent;
  let fixture: ComponentFixture<EditChallengeComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EditChallengeComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(EditChallengeComponent);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
