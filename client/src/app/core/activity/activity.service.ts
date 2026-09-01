import { Injectable, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';
import { Activity } from '../../shared/models/activity.model';
import { map, tap, switchMap } from 'rxjs';

@Injectable({
  providedIn: 'root'
})
export class ActivityService {

  private readonly baseUrl = environment.apiUrl;

  private activities = signal<Activity[]>([]);

  constructor(private http: HttpClient) {}

  // ─────────────────────────────────────────────
  // DATA
  // ─────────────────────────────────────────────

  getAll(): Activity[] {
    return this.activities();
  }

  getActivities() {
    return this.activities;
  }

  // ─────────────────────────────────────────────
  // LOAD FROM BACKEND
  // ─────────────────────────────────────────────

  loadActivities() {
    return this.http
      .get<any[]>(`${this.baseUrl}/activities`)
      .pipe(
        map(activities =>
          activities.map(a => this.mapActivityFromApi(a))
        ),
        tap(activities => {
          this.activities.set(activities);
        })
      );
  }

  // ─────────────────────────────────────────────
  // ADD ACTIVITY
  // ─────────────────────────────────────────────

  addActivity(
    type: Activity['type'],
    description: string,
    duration: number,
    intensity?: number
  ) {

    const event = {
      event_type: 'activity_added',

      payload: {
        activity_type:
          type === 'study'
            ? 'Study'
            : 'Training',

        description,

        minutes: duration,

        intensity:
          type === 'training'
            ? intensity
            : undefined
      }
    };

    return this.http
      .post<any>(
        `${this.baseUrl}/event`,
        event
      )
      .pipe(

        map(data =>
          this.mapActivityFromApi(data)
        ),

        tap(activity => {

          this.activities.update(
            activities => [
              ...activities,
              activity
            ]
          );

        })

      );
  }

  // ─────────────────────────────────────────────
  // API → FRONTEND
  // ─────────────────────────────────────────────

  private mapActivityFromApi(data: any): Activity {

    return {
      id: data.id,

      userId: data.user_id,

      type: data.activity_type.toLowerCase(),

      description: data.description ?? '',

      timestamp:
        new Date(data.created_at).toISOString(),

      duration: data.minutes,

      intensity:
        data.intensity,
    };
  }

  // ─────────────────────────────────────────────
  // SCORE
  // ─────────────────────────────────────────────

  getActivityScore(activity: Activity): number {

    if (activity.type === 'study') {
      return activity.duration;
    }

    if (activity.type === 'training') {
      return activity.duration *
        (activity.intensity ?? 1);
    }

    return 0;
  }
}