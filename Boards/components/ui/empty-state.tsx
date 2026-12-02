import * as React from "react";
import { Card, CardContent } from "./card";

export function EmptyState({
  title,
  description,
  className,
  children,
}: {
  title: string;
  description?: string;
  className?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card data-kit="empty-state" className={className}>
      <CardContent>
        <div className="flex flex-col items-center justify-center gap-3 py-10 text-center">
          <div className="space-y-1">
            <h2 className="text-base font-medium">{title}</h2>
            {description !== undefined ? (
              <p className="max-w-md text-sm text-muted-foreground">{description}</p>
            ) : null}
          </div>
          {children !== undefined ? <div className="pt-1">{children}</div> : null}
        </div>
      </CardContent>
    </Card>
  );
}
