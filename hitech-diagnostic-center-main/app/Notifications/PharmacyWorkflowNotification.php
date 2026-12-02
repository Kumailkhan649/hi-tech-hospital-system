<?php

namespace App\Notifications;

use Illuminate\Notifications\Notification;

class PharmacyWorkflowNotification extends Notification
{
    public function __construct(
        public readonly string $eventKey,
        public readonly string $title,
        public readonly string $message,
        public readonly string $category,
        public readonly ?string $url
    ) {}

    public function via(object $notifiable): array
    {
        return ['database'];
    }

    public function toArray(object $notifiable): array
    {
        return [
            'event_key' => $this->eventKey,
            'title' => $this->title,
            'message' => $this->message,
            'category' => $this->category,
            'audience_role' => (string) ($notifiable->role?->slug ?? ''),
            'url' => $this->url,
        ];
    }
}