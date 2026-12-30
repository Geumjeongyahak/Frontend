import { describe, expect, it } from "vitest";
import { buildPurchaseReport } from "./buildPurchaseReport";

describe("buildPurchaseReport", () => {
  it("keeps every staff prepaid transaction when editing", () => {
    expect(
      buildPurchaseReport({
        source: "staff",
        prepaid: true,
        editing: true,
        requestedItemNames: ["국어", "수학"],
        items: [
          { name: "첫 거래", vendorId: "2", price: "30", paymentMethod: "CARD" },
          {
            name: "둘째 거래",
            vendorId: "3",
            price: "50",
            paymentMethod: "CASH",
            receiptFileId: "old",
          },
        ],
        uploadedReceiptIds: [null, "new"],
      }),
    ).toEqual({
      transactions: [
        { vendorId: 2, itemNames: ["국어", "수학"], amount: 30, paymentMethod: "CARD" },
        {
          vendorId: 3,
          itemNames: ["국어", "수학"],
          amount: 50,
          paymentMethod: "CASH",
          receiptFileId: "new",
        },
      ],
    });
  });
  it("uses all requested names and the first transaction's payment method for staff prepayment", () => {
    expect(
      buildPurchaseReport({
        source: "staff",
        prepaid: true,
        editing: false,
        requestedItemNames: ["국어", "", "수학"],
        items: [
          { name: "무시", vendorId: "2", price: "30", paymentMethod: "CARD", receiptFileId: "old" },
          { name: "추가", vendorId: "3", price: "40" },
        ],
        uploadedReceiptIds: ["new", null],
      }),
    ).toEqual({
      transactions: [
        {
          vendorId: 2,
          itemNames: ["국어", "", "수학"],
          amount: 30,
          paymentMethod: "CARD",
          receiptFileId: "new",
        },
      ],
    });
  });

  it.each(["staff", "mobile"] as const)(
    "splits %s transaction names and retains receipts",
    (source) => {
      const items = [
        {
          name: " 국어, , 수학 ",
          vendorId: "2",
          price: "30",
          receiptFileId: "old",
          paymentMethod: "CARD" as const,
        },
        { name: "영어, 과학", vendorId: "3", price: "50" },
      ];
      const input = { items, uploadedReceiptIds: [null, "new"] };
      const body =
        source === "staff"
          ? buildPurchaseReport({
              ...input,
              source,
              prepaid: false,
              editing: false,
              requestedItemNames: [],
            })
          : buildPurchaseReport({ ...input, source });
      expect(body).toEqual({
        transactions: [
          { vendorId: 2, itemNames: ["국어", "수학"], amount: 30, receiptFileId: "old" },
          { vendorId: 3, itemNames: ["영어", "과학"], amount: 50, receiptFileId: "new" },
        ],
      });
    },
  );
});
