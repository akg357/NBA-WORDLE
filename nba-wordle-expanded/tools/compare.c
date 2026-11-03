#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* A small command-line version of the website's clue comparisons. */
typedef struct
{
    char name[80];
    char team[10];
    char conference[10];
    char division[20];
    char position[10];
    int height;
    int number;
} Player;

void compare_text(const char *label, const char *guess, const char *answer)
{
    printf("%s: %s (%s)\n", label, guess, strcmp(guess, answer) == 0 ? "match" : "no match");
}

void compare_number(const char *label, int guess, int answer, int limit)
{
    if (guess == answer)
    {
        printf("%s: %d (match)\n", label, guess);
    }
    else
    {
        printf("%s: %d (%s, answer is %s)\n", label, guess,
            abs(guess - answer) <= limit ? "close" : "no match",
            guess < answer ? "higher" : "lower");
    }
}

int main(int argc, char *argv[])
{
    if (argc != 4)
    {
        fprintf(stderr, "Usage: compare data/players.csv \"Guess name\" \"Answer name\"\n");
        return 1;
    }
    FILE *file = fopen(argv[1], "r");
    if (!file)
    {
        perror("Cannot open player file");
        return 1;
    }
    Player guess =
    {0};
    Player answer =
    {0};
    Player player;
    char line[300];
    int found_guess = 0;
    int found_answer = 0;
    while (fgets(line, sizeof(line), file))
    {
        int count = sscanf(line, "%79[^,],%9[^,],%9[^,],%19[^,],%9[^,],%d,%d",
            player.name, player.team, player.conference, player.division,
            player.position, &player.height, &player.number);
        if (count != 7)
        {
            continue;
        }
        if (strcmp(player.name, argv[2]) == 0)
        {
            guess = player;
            found_guess = 1;
        }
        if (strcmp(player.name, argv[3]) == 0)
        {
            answer = player;
            found_answer = 1;
        }
    }
    fclose(file);
    if (!found_guess || !found_answer)
    {
        fprintf(stderr, "Player not found. Use the exact name from the CSV.\n");
        return 1;
    }
    compare_text("Team", guess.team, answer.team);
    compare_text("Conference", guess.conference, answer.conference);
    compare_text("Division", guess.division, answer.division);
    const char *position_result = "no match";
    if (strcmp(guess.position, answer.position) == 0)
    {
        position_result = "match";
    }
    else
    {
        for (int i = 0; guess.position[i]; i++)
        {
            if (guess.position[i] != '-' && strchr(answer.position, guess.position[i]))
            {
                position_result = "shared position";
            }
        }
    }
    printf("Position: %s (%s)\n", guess.position, position_result);
    compare_number("Height in inches", guess.height, answer.height, 2);
    compare_number("Jersey number", guess.number, answer.number, 5);
    return 0;
}
